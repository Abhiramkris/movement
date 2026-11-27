const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { logSecurityEvent } = require('../middleware/auditLogger');
const { generateFingerprint } = require('../middleware/sessionGuard');
const { validationResult } = require('express-validator');

const getLoginPage = (req, res) => {
    res.render('admin/login');
};

const login = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
            return res.status(400).json({ errors: errors.array() });
        }
        return res.status(400).send('Validation failed');
    }

    const { username, password } = req.body;

    try {
        // 1. Query admin_users table in MySQL
        const [users] = await db.query(
            'SELECT * FROM admin_users WHERE username = ? OR email = ? LIMIT 1',
            [username, username]
        );

        let authenticatedUser = null;

        if (users.length > 0) {
            const user = users[0];

            // Check if account is active
            if (!user.is_active) {
                await logSecurityEvent({
                    action: 'ADMIN_LOGIN_INACTIVE',
                    req,
                    statusCode: 403,
                    userId: user.id,
                    username: user.username,
                    details: { reason: 'Account deactivated' }
                });
                const msg = 'Account is deactivated. Please contact the administrator.';
                return (req.xhr || req.headers.accept?.indexOf('json') > -1)
                    ? res.status(403).json({ error: msg })
                    : res.status(403).send(msg);
            }

            // Check brute-force account lockout (15 minutes after 5 failed attempts)
            if (user.locked_until && new Date(user.locked_until) > new Date()) {
                const remainingMin = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
                await logSecurityEvent({
                    action: 'ADMIN_LOGIN_LOCKED',
                    req,
                    statusCode: 429,
                    userId: user.id,
                    username: user.username,
                    details: { lockedUntil: user.locked_until, remainingMin }
                });
                const msg = `Account temporarily locked due to multiple failed login attempts. Try again in ${remainingMin} minute(s).`;
                return (req.xhr || req.headers.accept?.indexOf('json') > -1)
                    ? res.status(429).json({ error: msg })
                    : res.status(429).send(msg);
            }

            // Verify bcrypt password hash
            const isMatch = await bcrypt.compare(password, user.password_hash);

            if (isMatch) {
                authenticatedUser = user;
                // Reset failed attempts & record last_login
                await db.query(
                    'UPDATE admin_users SET failed_login_attempts = 0, locked_until = NULL, last_login = NOW() WHERE id = ?',
                    [user.id]
                );
            } else {
                // Increment failed login count
                const attempts = (user.failed_login_attempts || 0) + 1;
                let lockSql = 'UPDATE admin_users SET failed_login_attempts = ?';
                const lockParams = [attempts];

                if (attempts >= 5) {
                    lockSql += ', locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE)';
                }
                lockSql += ' WHERE id = ?';
                lockParams.push(user.id);

                await db.query(lockSql, lockParams);

                await logSecurityEvent({
                    action: 'ADMIN_LOGIN_FAILED',
                    req,
                    statusCode: 401,
                    userId: user.id,
                    username: user.username,
                    details: { attempts, locked: attempts >= 5 }
                });
            }
        } else if (
            // Fallback to .env only if admin_users is somehow empty
            process.env.ADMIN_USERNAME &&
            process.env.ADMIN_PASSWORD &&
            username === process.env.ADMIN_USERNAME &&
            password === process.env.ADMIN_PASSWORD
        ) {
            authenticatedUser = { id: 0, username: process.env.ADMIN_USERNAME, role: 'admin' };
        }

        if (authenticatedUser) {
            // Prevent Session Fixation: Regenerate session ID upon privilege escalation
            await new Promise((resolve, reject) => {
                req.session.regenerate(err => {
                    if (err) return reject(err);
                    resolve();
                });
            });

            const fp = generateFingerprint(req);

            req.session.isAdmin = true;
            req.session.adminUser = {
                id: authenticatedUser.id,
                username: authenticatedUser.username,
                role: authenticatedUser.role || 'admin'
            };
            req.session.fingerprint = {
                hash: fp.hash,
                subnet: fp.subnet,
                ua: fp.ua,
                createdAt: Date.now(),
                lastActive: Date.now()
            };

            const token = jwt.sign(
                {
                    id: authenticatedUser.id,
                    username: authenticatedUser.username,
                    role: authenticatedUser.role || 'admin',
                    fpHash: fp.hash
                },
                process.env.JWT_SECRET || 'movement-science-jwt-secret-fallback',
                { expiresIn: '12h' }
            );

            res.cookie('admin_jwt', token, {
                httpOnly: true,
                sameSite: 'strict',
                secure: 'auto'
            });

            await logSecurityEvent({
                action: 'ADMIN_LOGIN_SUCCESS',
                req,
                statusCode: 200,
                userId: authenticatedUser.id,
                username: authenticatedUser.username
            });

            return req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error on admin login:', saveErr);
                if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
                    return res.json({ redirect: '/admin/dashboard' });
                }
                return res.redirect('/admin/dashboard');
            });
        }

        await logSecurityEvent({
            action: 'ADMIN_LOGIN_FAILED',
            req,
            statusCode: 401,
            details: { attemptedUsername: username }
        });

        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        res.status(401).send('Invalid credentials. <a href="/admin/login">Try again</a>');
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Internal authentication error' });
    }
};

const logout = (req, res) => {
    logSecurityEvent({
        action: 'ADMIN_LOGOUT',
        req,
        statusCode: 200
    });
    req.session.destroy(() => {
        res.clearCookie('admin_jwt');
        res.clearCookie('ms_sess_id');
        res.redirect('/admin/login');
    });
};

module.exports = {
    getLoginPage,
    login,
    logout
};
