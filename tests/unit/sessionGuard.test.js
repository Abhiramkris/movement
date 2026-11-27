const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generateFingerprint, getIpSubnet, sessionHijackGuard } = require('../../middleware/sessionGuard');

describe('Unit: Session Hijack Guard Middleware', () => {
    it('getIpSubnet should correctly calculate /24 subnet for IPv4 addresses', () => {
        assert.equal(getIpSubnet('203.0.113.195'), '203.0.113.0');
        assert.equal(getIpSubnet('192.168.1.50'), '192.168.1.0');
        assert.equal(getIpSubnet('127.0.0.1'), 'localhost');
        assert.equal(getIpSubnet('::1'), 'localhost');
    });

    it('getIpSubnet should calculate /64 prefix for IPv6 addresses', () => {
        const v6 = '2001:0db8:85a3:0000:0000:8a2e:0370:7334';
        assert.equal(getIpSubnet(v6), '2001:0db8:85a3:0000::/64');
    });

    it('generateFingerprint should produce deterministic HMAC hash for identical client', () => {
        const req1 = {
            headers: {
                'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
                'cf-connecting-ip': '203.0.113.10'
            }
        };
        const req2 = {
            headers: {
                'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
                'cf-connecting-ip': '203.0.113.25' // same /24 subnet
            }
        };

        const fp1 = generateFingerprint(req1);
        const fp2 = generateFingerprint(req2);

        assert.equal(fp1.hash, fp2.hash);
        assert.equal(fp1.subnet, '203.0.113.0');
    });

    it('generateFingerprint should change if User-Agent or network subnet differs', () => {
        const reqOriginal = {
            headers: {
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
                'cf-connecting-ip': '203.0.113.10'
            }
        };
        const reqAttacker = {
            headers: {
                'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)',
                'cf-connecting-ip': '198.51.100.99' // completely different IP and UA
            }
        };

        const fpOrig = generateFingerprint(reqOriginal);
        const fpAttack = generateFingerprint(reqAttacker);

        assert.notEqual(fpOrig.hash, fpAttack.hash);
    });

    it('sessionHijackGuard should pass unmodified when session has no state', (t, done) => {
        const req = { session: {} };
        const res = {};
        sessionHijackGuard(req, res, () => {
            done();
        });
    });

    it('sessionHijackGuard should bind fingerprint when session gains authenticated state', () => {
        const req = {
            session: { isAdmin: true },
            headers: {
                'user-agent': 'SafeBrowser/1.0',
                'cf-connecting-ip': '203.0.113.10'
            }
        };
        const res = {};
        sessionHijackGuard(req, res, () => {
            assert.ok(req.session.fingerprint);
            assert.ok(req.session.fingerprint.hash);
            assert.equal(req.session.fingerprint.ua, 'SafeBrowser/1.0');
        });
    });

    it('sessionHijackGuard should destroy session and return 401 when fingerprint mismatch occurs', () => {
        let destroyed = false;
        let statusCode = null;
        let responseJson = null;

        const req = {
            session: {
                isAdmin: true,
                fingerprint: {
                    hash: 'legitimate-fingerprint-hash',
                    subnet: '203.0.113.0',
                    ua: 'OriginalBrowser/1.0',
                    createdAt: Date.now(),
                    lastActive: Date.now()
                },
                destroy: (cb) => {
                    destroyed = true;
                    cb();
                }
            },
            headers: {
                'user-agent': 'AttackerBrowser/2.0',
                'cf-connecting-ip': '198.51.100.22',
                accept: 'application/json'
            },
            xhr: true
        };

        const res = {
            clearCookie: () => {},
            status: (code) => {
                statusCode = code;
                return {
                    json: (data) => {
                        responseJson = data;
                    }
                };
            }
        };

        sessionHijackGuard(req, res, () => {
            assert.fail('Should not call next() on session hijack');
        });

        assert.equal(destroyed, true);
        assert.equal(statusCode, 401);
        assert.ok(responseJson.error.includes('Session terminated'));
    });
});
