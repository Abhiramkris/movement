const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { getClientIp, cloudflareMiddleware } = require('../../middleware/cloudflare');

describe('Unit: Cloudflare Integration Middleware', () => {
    it('getClientIp should prioritize CF-Connecting-IP over other headers', () => {
        const req = {
            headers: {
                'cf-connecting-ip': '203.0.113.195',
                'x-forwarded-for': '198.51.100.1, 10.0.0.1'
            },
            ip: '10.0.0.1'
        };
        const ip = getClientIp(req);
        assert.equal(ip, '203.0.113.195');
    });

    it('getClientIp should fallback to X-Forwarded-For if CF-Connecting-IP is absent', () => {
        const req = {
            headers: {
                'x-forwarded-for': '198.51.100.42, 10.0.0.1'
            },
            ip: '10.0.0.1'
        };
        const ip = getClientIp(req);
        assert.equal(ip, '198.51.100.42');
    });

    it('getClientIp should strip ::ffff: prefix from IPv4-mapped IPv6 addresses', () => {
        const req = {
            headers: {},
            ip: '::ffff:192.168.1.100'
        };
        const ip = getClientIp(req);
        assert.equal(ip, '192.168.1.100');
    });

    it('cloudflareMiddleware should populate req.cf with ray, country, and clientIp', () => {
        const req = {
            headers: {
                'cf-ray': '8f1234567890abcd-LHR',
                'cf-ipcountry': 'gb',
                'cf-connecting-ip': '203.0.113.5'
            }
        };
        const setHeaders = {};
        const res = {
            setHeader: (key, val) => {
                setHeaders[key] = val;
            }
        };

        let nextCalled = false;
        cloudflareMiddleware(req, res, () => {
            nextCalled = true;
        });

        assert.equal(nextCalled, true);
        assert.equal(req.clientIp, '203.0.113.5');
        assert.equal(req.cf.isCloudflare, true);
        assert.equal(req.cf.ray, '8f1234567890abcd-LHR');
        assert.equal(req.cf.country, 'GB');
        assert.equal(setHeaders['CF-Ray'], '8f1234567890abcd-LHR');
        assert.equal(setHeaders['X-Content-Type-Options'], 'nosniff');
        assert.equal(setHeaders['X-Frame-Options'], 'SAMEORIGIN');
    });
});
