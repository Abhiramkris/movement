const { getIpSubnet, generateFingerprint } = require('../utils/fingerprint');
const { logSecurityEvent } = require('./auditLogger');

/**
 * Middleware to detect and defend against Session Hijacking and Fixation.
 * Focuses on protecting authenticated administrative sessions (Admin Portal).
 */
function sessionHijackGuard(req, res, next) {
    if (!req.session) return next();

    // Skip static assets and internal browser diagnostics (e.g. DevTools)
    const url = req.originalUrl || req.url || '';
    if (
        url.startsWith('/.well-known') ||
        url.startsWith('/css/') ||
        url.startsWith('/images/') ||
        url.startsWith('/js/') ||
        url.includes('.ico') ||
        url.includes('.png') ||
        url.includes('.jpg')
    ) {
        return next();
    }

    // Protect authenticated administrative sessions against cookie theft and device hijacking
    const hasAdminSession = req.session.isAdmin || req.session.adminUser;
    if (!hasAdminSession) return next();

    const fp = generateFingerprint(req);
    const now = Date.now();

    // 1. First time admin session is active: bind fingerprint
    if (!req.session.fingerprint) {
        req.session.fingerprint = {
            hash: fp.hash,
            subnet: fp.subnet,
            ua: fp.ua,
            createdAt: now,
            lastActive: now
        };
        return next();
    }

    const sessionFp = req.session.fingerprint;

    // 2. Inactivity Timeout: 2 hours of inactivity
    const INACTIVITY_TIMEOUT = 2 * 60 * 60 * 1000;
    if (now - sessionFp.lastActive > INACTIVITY_TIMEOUT) {
        req.session.destroy(() => {
            res.clearCookie('ms_sess_id');
            res.clearCookie('admin_jwt');
            if (req.xhr || req.headers.accept?.includes('application/json')) {
                return res.status(401).json({ error: 'Session expired due to inactivity' });
            }
            return res.redirect('/admin/login?error=session_expired');
        });
        return;
    }

    // 3. Absolute Session Lifetime: 12 hours maximum
    const MAX_LIFETIME = 12 * 60 * 60 * 1000;
    if (now - sessionFp.createdAt > MAX_LIFETIME) {
        req.session.destroy(() => {
            res.clearCookie('ms_sess_id');
            res.clearCookie('admin_jwt');
            if (req.xhr || req.headers.accept?.includes('application/json')) {
                return res.status(401).json({ error: 'Session maximum lifetime exceeded' });
            }
            return res.redirect('/admin/login?error=session_expired');
        });
        return;
    }

    // 4. Fingerprint Match Verification (User-Agent + Subnet)
    // On local development (localhost/127.0.0.1), tolerate devtools responsive mode / viewport emulation
    const isLocalhostSession = sessionFp.subnet === 'localhost' && fp.subnet === 'localhost';

    if (!isLocalhostSession && sessionFp.hash !== fp.hash) {
        // High-severity security event: Admin session hijacking attempt detected
        logSecurityEvent({
            action: 'SESSION_HIJACK_DETECTED',
            req,
            statusCode: 401,
            userId: req.session.adminUser?.id || null,
            username: req.session.adminUser?.username || null,
            details: {
                reason: 'Cryptographic fingerprint mismatch',
                expectedSubnet: sessionFp.subnet,
                incomingSubnet: fp.subnet,
                expectedUa: sessionFp.ua,
                incomingUa: fp.ua
            }
        });

        req.session.destroy(() => {
            res.clearCookie('ms_sess_id');
            res.clearCookie('admin_jwt');
            if (req.xhr || req.headers.accept?.includes('application/json')) {
                return res.status(401).json({
                    error: 'Security alert: Session terminated due to network/device mismatch (Session Hijacking protection).'
                });
            }
            return res.redirect('/admin/login?error=hijack_prevented');
        });
        return;
    }

    // Valid admin request: refresh lastActive timestamp
    sessionFp.lastActive = now;
    next();
}

module.exports = {
    generateFingerprint,
    getIpSubnet,
    sessionHijackGuard
};
