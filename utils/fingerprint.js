const crypto = require('crypto');
const { getClientIp } = require('../middleware/cloudflare');

/**
 * Extract network subnet for client IP to tolerate ISP load-balancing jitter
 * while blocking requests from different external networks or proxies.
 */
function getIpSubnet(ip) {
    if (!ip) return 'unknown';
    if (ip === '::1' || ip === '127.0.0.1' || ip.endsWith('127.0.0.1')) return 'localhost';

    const clean = ip.replace(/^::ffff:/, '');
    // IPv4: /24 subnet (e.g. 198.51.100.0)
    if (clean.includes('.')) {
        const parts = clean.split('.');
        if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
    // IPv6: /64 prefix
    if (clean.includes(':')) {
        const parts = clean.split(':');
        return parts.slice(0, 4).join(':') + '::/64';
    }
    return clean;
}

/**
 * Generate cryptographic client fingerprint
 */
function generateFingerprint(req) {
    const ip = getClientIp(req);
    const subnet = getIpSubnet(ip);
    const ua = (req?.headers?.['user-agent'] || 'unknown').trim();
    const secret = process.env.SESSION_SECRET || 'movement-science-session-secret-fallback';

    const hash = crypto
        .createHmac('sha256', secret)
        .update(`${subnet}|${ua}`)
        .digest('hex');

    return {
        hash,
        subnet,
        ua,
        ip
    };
}

module.exports = {
    getIpSubnet,
    generateFingerprint
};
