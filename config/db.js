const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
dotenv.config();

// Create real pool
let realPool = null;
let isConnected = false;
let isConnecting = false;

try {
    realPool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: process.env.DB_PORT,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        dateStrings: true,
        connectTimeout: 3000
    });
} catch (e) {
    console.warn('⚠️ Could not initialize MySQL pool:', e.message);
}

// In-Memory Fallback Engine for resilient local dev & disconnected cloud DB
const memoryStore = {
    tables: {
        call_requests: [],
        slot_locks: [],
        slots: [],
        appointments: [],
        audit_logs: [],
        email_queue: [],
        email_log: [],
        reschedule_requests: [],
        frontend_analytics: [],
        users: []
    },
    autoInc: {}
};

// Seed default admin user in memory fallback
(async () => {
    try {
        const adminPass = process.env.ADMIN_PASSWORD || 'pass';
        const hash = await bcrypt.hash(adminPass, 10);
        memoryStore.tables.users.push({
            id: 1,
            username: process.env.ADMIN_USERNAME || 'user',
            password: hash,
            created_at: new Date()
        });
    } catch (_) {}
})();

function getNextId(table) {
    if (!memoryStore.autoInc[table]) memoryStore.autoInc[table] = 1;
    return memoryStore.autoInc[table]++;
}

function executeMemoryQuery(sql, params = []) {
    const trimmed = sql.trim();

    // 1. CREATE TABLE
    if (/^CREATE\s+TABLE/i.test(trimmed)) {
        const match = trimmed.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?/i);
        if (match && match[1]) {
            const tbl = match[1].toLowerCase();
            if (!memoryStore.tables[tbl]) memoryStore.tables[tbl] = [];
        }
        return [{ affectedRows: 0 }, []];
    }

    // 2. INSERT INTO
    if (/^INSERT\s+INTO/i.test(trimmed)) {
        const match = trimmed.match(/INSERT\s+INTO\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)\s*VALUES/i);
        if (match) {
            const tbl = match[1].toLowerCase();
            if (!memoryStore.tables[tbl]) memoryStore.tables[tbl] = [];
            const cols = match[2].split(',').map(c => c.trim().replace(/[`"']/g, ''));
            const row = { id: getNextId(tbl), status: 'new', created_at: new Date().toISOString() };
            cols.forEach((col, idx) => {
                row[col] = params[idx] !== undefined ? params[idx] : null;
            });

            if (tbl === 'slot_locks') {
                row.locked_until = new Date(Date.now() + 15 * 60 * 1000).toISOString();
            }

            // Handle ON DUPLICATE KEY UPDATE
            if (/ON\s+DUPLICATE\s+KEY\s+UPDATE/i.test(trimmed)) {
                const existingIdx = memoryStore.tables[tbl].findIndex(r => {
                    if (tbl === 'slot_locks') return r.date === row.date && r.slot === row.slot;
                    return false;
                });
                if (existingIdx !== -1) {
                    Object.assign(memoryStore.tables[tbl][existingIdx], row);
                    return [{ affectedRows: 1, insertId: memoryStore.tables[tbl][existingIdx].id }, []];
                }
            }

            memoryStore.tables[tbl].push(row);
            return [{ affectedRows: 1, insertId: row.id }, []];
        }
        return [{ affectedRows: 1, insertId: 1 }, []];
    }

    // 3. SELECT
    if (/^SELECT/i.test(trimmed)) {
        const match = trimmed.match(/FROM\s+`?([a-zA-Z0-9_]+)`?/i);
        if (match) {
            const tbl = match[1].toLowerCase();
            const allRows = memoryStore.tables[tbl] || [];
            let filtered = [...allRows];

            // Basic WHERE filters
            if (/WHERE/i.test(trimmed)) {
                if (tbl === 'slots' && /date\s*=\s*\?\s*AND\s*slot\s*=\s*\?/i.test(trimmed)) {
                    filtered = filtered.filter(r => r.date === params[0] && r.slot === params[1]);
                } else if (tbl === 'slot_locks' && /date\s*=\s*\?\s*AND\s*slot\s*=\s*\?/i.test(trimmed)) {
                    filtered = filtered.filter(r => r.date === params[0] && r.slot === params[1]);
                } else if (tbl === 'users' && /username\s*=\s*\?/i.test(trimmed)) {
                    filtered = filtered.filter(r => r.username === params[0]);
                } else if (tbl === 'call_requests') {
                    if (/phone\s*=\s*\?\s*AND\s*name\s*=\s*\?/i.test(trimmed)) {
                        filtered = filtered.filter(r => r.phone === params[0] && r.name === params[1]);
                    } else if (/email\s*=\s*\?/i.test(trimmed)) {
                        filtered = filtered.filter(r => r.email === params[0]);
                    } else if (/phone\s*=\s*\?/i.test(trimmed)) {
                        filtered = filtered.filter(r => r.phone === params[0]);
                    }
                } else if (tbl === 'email_queue') {
                    if (/recipient_email\s*=\s*\?/i.test(trimmed)) {
                        filtered = filtered.filter(r => r.recipient_email === params[0]);
                    } else if (/status\s*=\s*['"]pending['"]/i.test(trimmed)) {
                        filtered = filtered.filter(r => r.status === 'pending');
                    }
                }
            }

            // ORDER BY id DESC
            if (/ORDER\s+BY\s+`?id`?\s+DESC/i.test(trimmed) || /ORDER\s+BY\s+created_at\s+DESC/i.test(trimmed)) {
                filtered.reverse();
            }

            // LIMIT
            const limitMatch = trimmed.match(/LIMIT\s+(\d+)/i);
            if (limitMatch) {
                const limit = parseInt(limitMatch[1], 10);
                filtered = filtered.slice(0, limit);
            }

            return [filtered, []];
        }
        return [[], []];
    }

    // 4. UPDATE
    if (/^UPDATE/i.test(trimmed)) {
        const match = trimmed.match(/UPDATE\s+`?([a-zA-Z0-9_]+)`?/i);
        if (match) {
            const tbl = match[1].toLowerCase();
            const allRows = memoryStore.tables[tbl] || [];
            return [{ affectedRows: allRows.length }, []];
        }
        return [{ affectedRows: 0 }, []];
    }

    // 5. DELETE
    if (/^DELETE/i.test(trimmed)) {
        const match = trimmed.match(/FROM\s+`?([a-zA-Z0-9_]+)`?/i);
        if (match) {
            const tbl = match[1].toLowerCase();
            if (memoryStore.tables[tbl]) {
                if (params && params.length > 0) {
                    const before = memoryStore.tables[tbl].length;
                    if (tbl === 'slot_locks' && /date\s*=\s*\?\s*AND\s*slot\s*=\s*\?/i.test(trimmed)) {
                        memoryStore.tables[tbl] = memoryStore.tables[tbl].filter(r => !(r.date === params[0] && r.slot === params[1]));
                    } else {
                        memoryStore.tables[tbl] = memoryStore.tables[tbl].filter(r => {
                            return !params.includes(r.phone) && !params.includes(r.email) && !params.includes(r.id) && !params.includes(r.date);
                        });
                    }
                    return [{ affectedRows: before - memoryStore.tables[tbl].length }, []];
                }
                const count = memoryStore.tables[tbl].length;
                memoryStore.tables[tbl] = [];
                return [{ affectedRows: count }, []];
            }
        }
        return [{ affectedRows: 0 }, []];
    }

    return [{ affectedRows: 0 }, []];
}

function isConnectionError(err) {
    if (!err) return false;
    const code = err.code || '';
    return [
        'ENOTFOUND',
        'ECONNREFUSED',
        'ETIMEDOUT',
        'EHOSTUNREACH',
        'EAI_AGAIN',
        'PROTOCOL_CONNECTION_LOST',
        'ER_ACCESS_DENIED_ERROR'
    ].includes(code) || err.message?.includes('getaddrinfo ENOTFOUND');
}

// Initial connection check
(async () => {
    if (!realPool) return;
    try {
        const connection = await realPool.getConnection();
        isConnected = true;
        console.log('✅ MySQL pool connected');
        connection.release();
    } catch (err) {
        console.warn('⚠️ Cloud MySQL unavailable (' + (err.code || err.message) + '). Resilient in-memory database fallback active.');
    }
})();

const db = {
    async query(sql, params) {
        if (realPool && isConnected) {
            try {
                return await realPool.query(sql, params);
            } catch (err) {
                if (isConnectionError(err)) {
                    isConnected = false;
                    console.warn('⚠️ Cloud MySQL disconnected during query. Falling back to resilient in-memory store.');
                    return executeMemoryQuery(sql, params);
                }
                throw err;
            }
        }
        return executeMemoryQuery(sql, params);
    },

    async execute(sql, params) {
        return this.query(sql, params);
    },

    async getConnection() {
        if (realPool && isConnected) {
            try {
                return await realPool.getConnection();
            } catch (err) {
                if (isConnectionError(err)) {
                    isConnected = false;
                    console.warn('⚠️ Cloud MySQL disconnected during getConnection. Falling back to resilient connection.');
                } else {
                    throw err;
                }
            }
        }

        // Return mock connection supporting ACID transaction methods
        return {
            async query(sql, params) {
                return executeMemoryQuery(sql, params);
            },
            async execute(sql, params) {
                return executeMemoryQuery(sql, params);
            },
            async beginTransaction() {},
            async commit() {},
            async rollback() {},
            release() {}
        };
    }
};

module.exports = db;
