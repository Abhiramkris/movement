const jwt = require('jsonwebtoken');
const { generateFingerprint } = require('./sessionGuard');
const { logSecurityEvent } = require('./auditLogger');

function requireAdmin(req, res, next) {
    if (req.session?.isAdmin) {
        req.adminUser = req.session.adminUser || { role: 'admin', username: 'admin' };
        return next();
    }

    const token =
        req.cookies?.admin_jwt ||
        req.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
        if (req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(401).json({ error: 'Unauthorized: Admin authentication required' });
        }
        return res.redirect('/admin/login');
    }

    try {
        const jwtSecret = process.env.JWT_SECRET || 'movement-science-jwt-secret-fallback';
        const decoded = jwt.verify(token, jwtSecret);

        // Session / Token Hijacking Protection: verify client fingerprint if bound
        if (decoded.fpHash) {
            const currentFp = generateFingerprint(req);
            if (decoded.fpHash !== currentFp.hash) {
                logSecurityEvent({
                    action: 'JWT_HIJACK_DETECTED',
                    req,
                    statusCode: 401,
                    userId: decoded.id,
                    username: decoded.username,
                    details: {
                        reason: 'JWT fingerprint mismatch',
                        tokenFp: decoded.fpHash,
                        currentFp: currentFp.hash
                    }
                });
                res.clearCookie?.('admin_jwt');
                res.clearCookie?.('ms_sess_id');
                if (req.session) {
                    req.session.destroy?.(() => {});
                }
                if (req.xhr || req.headers.accept?.includes('application/json')) {
                    return res.status(401).json({ error: 'Security violation: token hijacked or device mismatch' });
                }
                return res.redirect('/admin/login?error=hijack_prevented');
            }
        }

        req.adminUser = decoded;
        if (req.session) {
            req.session.isAdmin = true;
            req.session.adminUser = decoded;
        }
        next();
    } catch {
        if (req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(401).json({ error: 'Session expired or invalid token' });
        }
        res.clearCookie?.('admin_jwt');
        res.redirect('/admin/login');
    }
}

module.exports = {
    requireAdmin
};
