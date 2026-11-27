const db = require('../config/db');
const { getClientIp } = require('./cloudflare');
const { generateFingerprint } = require('../utils/fingerprint');

/**
 * Helper to record a structured audit log event directly
 */
async function logSecurityEvent({
    action,
    req = null,
    statusCode = 200,
    userId = null,
    username = null,
    details = null
}) {
    try {
        const method = req ? req.method : 'SYSTEM';
        const route = req ? (req.originalUrl || req.url) : 'internal';
        const ip = req ? getClientIp(req) : '127.0.0.1';
        const userAgent = req ? (req.headers['user-agent'] || '').slice(0, 255) : 'system';
        const fp = req ? generateFingerprint(req) : { hash: 'system', subnet: 'local' };
        const country = req?.cf?.country || req?.headers?.['cf-ipcountry'] || 'GB';
        const language = req ? (req.headers['accept-language'] || '').slice(0, 60) : 'en';

        const resolvedUserId = userId || req?.session?.adminUser?.id || req?.adminUser?.id || null;
        const resolvedUsername = username || req?.session?.adminUser?.username || req?.adminUser?.username || `Visitor [${country}|${fp.hash.substring(0, 8)}]`;

        let payloadDetails = typeof details === 'object' && details !== null ? { ...details } : (details ? { info: details } : {});
        payloadDetails.browser_fingerprint = {
            hash: fp.hash,
            subnet: fp.subnet,
            ip: ip,
            country: country,
            ray: req?.cf?.ray || req?.headers?.['cf-ray'] || null,
            ua: userAgent,
            lang: language
        };

        if (req?.cf && (req.cf.ray || req.cf.country)) {
            payloadDetails.cf_ray = req.cf.ray;
            payloadDetails.cf_country = req.cf.country;
        }

        const serializedDetails = JSON.stringify(payloadDetails);

        await db.query(
            `INSERT INTO audit_logs (action, method, route, status_code, ip_address, user_agent, user_id, user_identity, details)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [action, method, route, statusCode, ip, userAgent, resolvedUserId, resolvedUsername, serializedDetails]
        );
    } catch (err) {
        console.error('Failed to write security audit log:', err.message);
    }
}

/**
 * Express middleware to audit all incoming HTTP requests and capture browser fingerprint
 */
function auditLogger(req, res, next) {
    // Skip static assets to prevent log bloat
    const url = req.originalUrl || req.url;
    if (
        url.startsWith('/css/') ||
        url.startsWith('/images/') ||
        url.startsWith('/js/') ||
        url.includes('.ico') ||
        url.includes('.png') ||
        url.includes('.jpg') ||
        url.includes('.mp4')
    ) {
        return next();
    }

    const startHrTime = process.hrtime.bigint();

    res.on('finish', () => {
        const elapsedNs = process.hrtime.bigint() - startHrTime;
        const responseTimeMs = Number(elapsedNs) / 1e6;

        const ip = getClientIp(req);
        const userAgent = (req.headers['user-agent'] || '').slice(0, 255);
        const fp = generateFingerprint(req);
        const country = req.cf?.country || req.headers['cf-ipcountry'] || 'GB';
        const language = (req.headers['accept-language'] || '').slice(0, 60);

        const userId = req.session?.adminUser?.id || req.adminUser?.id || null;
        const username = req.session?.adminUser?.username || req.adminUser?.username || `Visitor [${country}|${fp.hash.substring(0, 8)}]`;

        // Determine action category
        let action = 'HTTP_REQUEST';
        if (url.startsWith('/admin')) {
            action = 'ADMIN_REQUEST';
        } else if (url.startsWith('/api/analytics')) {
            action = 'FRONTEND_ANALYTICS';
        } else if (req.method === 'POST') {
            action = 'FORM_SUBMISSION';
        }

        // Mask sensitive parameters in query / body before logging details
        const safeQuery = { ...req.query };
        const safeBody = { ...req.body };
        if (safeBody.password) safeBody.password = '[REDACTED]';
        if (safeBody.otp) safeBody.otp = '[REDACTED]';

        const details = {
            query: Object.keys(safeQuery).length > 0 ? safeQuery : undefined,
            body: Object.keys(safeBody).length > 0 ? safeBody : undefined,
            browser_fingerprint: {
                hash: fp.hash,
                subnet: fp.subnet,
                ip: ip,
                country: country,
                ray: req.cf?.ray || req.headers['cf-ray'] || null,
                ua: userAgent,
                lang: language
            }
        };

        if (req.cf?.ray) details.cf_ray = req.cf.ray;
        if (req.cf?.country) details.cf_country = req.cf.country;

        db.query(
            `INSERT INTO audit_logs 
             (action, method, route, status_code, ip_address, user_agent, user_id, user_identity, details, response_time_ms)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                action,
                req.method,
                url.slice(0, 255),
                res.statusCode,
                ip,
                userAgent,
                userId,
                username,
                JSON.stringify(details),
                parseFloat(responseTimeMs.toFixed(2))
            ]
        ).catch(err => {
            console.error('Audit log error:', err.message);
        });
    });

    next();
}

module.exports = {
    auditLogger,
    logSecurityEvent
};
