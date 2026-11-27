const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../../config/db');

process.env.NODE_ENV = 'test';
const app = require('../../app');

describe('Integration: Session Hijacking & Cloudflare Protection', () => {
    const adminUser = 'admin';
    const adminPass = 'MoveSci#2026!Admin';
    const legitimateUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';
    const legitimateIp = '203.0.113.15';

    let legitimateCookies = null;

    it('POST /admin/login should regenerate session ID and bind client fingerprint', async () => {
        const res = await request(app)
            .post('/admin/login')
            .set('User-Agent', legitimateUa)
            .set('CF-Connecting-IP', legitimateIp)
            .set('CF-Ray', '8f1234567890abcd-LHR')
            .set('Accept', 'application/json')
            .send({ username: adminUser, password: adminPass });

        assert.equal(res.status, 200);
        assert.equal(res.body.redirect, '/admin/dashboard');

        // Check for Cloudflare Ray ID header propagation
        assert.equal(res.headers['cf-ray'], '8f1234567890abcd-LHR');
        assert.equal(res.headers['x-content-type-options'], 'nosniff');

        const setCookies = res.headers['set-cookie'];
        assert.ok(setCookies, 'Expected cookies in response');

        // Verify custom session cookie name ms_sess_id is used instead of connect.sid
        const sessCookie = setCookies.find(c => c.startsWith('ms_sess_id='));
        assert.ok(sessCookie, 'Expected ms_sess_id session cookie');
        assert.ok(sessCookie.includes('HttpOnly'), 'ms_sess_id must be HttpOnly');

        legitimateCookies = setCookies.map(c => c.split(';')[0]).join('; ');
    });

    it('GET /admin/dashboard should succeed when requested with legitimate device credentials', async () => {
        assert.ok(legitimateCookies);
        const res = await request(app)
            .get('/admin/dashboard')
            .set('Cookie', legitimateCookies)
            .set('User-Agent', legitimateUa)
            .set('CF-Connecting-IP', legitimateIp);

        assert.equal(res.status, 200);
    });

    it('GET /admin/dashboard should BLOCK attacker using stolen cookies from a different device/network', async () => {
        assert.ok(legitimateCookies);
        const attackerUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) HackClient/1.0';
        const attackerIp = '198.51.100.99';

        const res = await request(app)
            .get('/admin/dashboard')
            .set('Cookie', legitimateCookies)
            .set('User-Agent', attackerUa)
            .set('CF-Connecting-IP', attackerIp)
            .set('Accept', 'application/json');

        // Session hijack detected: must reject with 401
        assert.equal(res.status, 401);

        // Verify audit log caught the high-severity session hijacking attempt
        const [logs] = await db.query(
            "SELECT * FROM audit_logs WHERE action IN ('SESSION_HIJACK_DETECTED', 'JWT_HIJACK_DETECTED') ORDER BY id DESC LIMIT 1"
        );
        assert.ok(logs.length > 0, 'Expected session hijack audit log entry');
        assert.equal(logs[0].status_code, 401);
    });
});
