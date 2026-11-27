const net = require('net');

/**
 * Extract authentic client IP address, prioritizing Cloudflare proxy headers.
 * Order of precedence:
 * 1. CF-Connecting-IP (Authoritative client IP from Cloudflare)
 * 2. True-Client-IP (Enterprise Cloudflare header)
 * 3. X-Forwarded-For (First non-trusted IP)
 * 4. Express req.ip / socket remote address
 */
function getClientIp(req) {
    if (!req) return '127.0.0.1';

    // 1. Cloudflare connecting IP
    const cfIp = req.headers?.['cf-connecting-ip'] || req.headers?.['true-client-ip'];
    if (cfIp) {
        const clean = cfIp.trim();
        if (net.isIP(clean)) return clean;
    }

    // 2. Standard X-Forwarded-For (take the first IP in the list)
    const xff = req.headers?.['x-forwarded-for'];
    if (xff) {
        const firstIp = xff.split(',')[0].trim();
        if (net.isIP(firstIp)) return firstIp;
    }

    // 3. Fallback to req.ip or socket remote address
    const directIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    return directIp.replace(/^::ffff:/, '');
}

/**
 * Middleware providing Cloudflare edge integration & defense-in-depth:
 * - Detects and normalizes Cloudflare request metadata (Ray ID, Country, Visitor scheme)
 * - Assigns normalized `req.clientIp`
 * - Enforces Security Headers (HSTS, NoSniff, X-Frame-Options, Ray ID propagation)
 * - Optional strict Cloudflare-only mode and country restrictions
 */
function cloudflareMiddleware(req, res, next) {
    const cfRay = req.headers['cf-ray'] || null;
    const cfCountry = req.headers['cf-ipcountry'] ? req.headers['cf-ipcountry'].toUpperCase() : null;
    const cfVisitor = req.headers['cf-visitor'] || null;
    const clientIp = getClientIp(req);

    const isCloudflare = Boolean(cfRay || req.headers['cf-connecting-ip']);

    // Attach structured Cloudflare context to request
    req.cf = {
        isCloudflare,
        ip: clientIp,
        ray: cfRay,
        country: cfCountry,
        visitor: cfVisitor
    };
    req.clientIp = clientIp;

    // Propagate Cloudflare Ray ID to response header for incident correlation
    if (cfRay) {
        res.setHeader('CF-Ray', cfRay);
        res.setHeader('X-Ray-Id', cfRay);
    }

    // Defense-in-depth security headers recommended for Cloudflare setups
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // HSTS (Strict-Transport-Security) only on actual remote HTTPS/Cloudflare, never on localhost
    const host = req.headers.host || '';
    const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
    const isHttps = !isLocal && (
        req.secure ||
        req.headers['x-forwarded-proto'] === 'https' ||
        (cfVisitor && cfVisitor.includes('https')) ||
        (process.env.NODE_ENV === 'production' && !isLocal)
    );

    if (isHttps) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }

    // Optional: Country blocking (if configured via CF_BLOCKED_COUNTRIES=RU,CN,etc.)
    if (process.env.CF_BLOCKED_COUNTRIES && cfCountry) {
        const blockedList = process.env.CF_BLOCKED_COUNTRIES.split(',').map(c => c.trim().toUpperCase());
        if (blockedList.includes(cfCountry)) {
            return res.status(403).json({
                error: 'Access denied from your region.',
                ray: cfRay
            });
        }
    }

    // Optional: Strict Cloudflare Origin Enforcement (prevent direct origin IP bypass)
    if (process.env.CF_STRICT_PROXY === 'true' && !isCloudflare) {
        return res.status(403).json({
            error: 'Direct origin access is forbidden. Requests must route through Cloudflare proxy.'
        });
    }

    next();
}

module.exports = {
    getClientIp,
    cloudflareMiddleware
};
