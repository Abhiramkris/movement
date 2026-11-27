const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../../config/db');

process.env.NODE_ENV = 'test';
const app = require('../../app');

describe('Integration: Admin Authentication & Security', () => {
    let authCookie = null;
    const adminUser = 'admin';
    const adminPass = 'MoveSci#2026!Admin';

    it('GET /admin/login should return 200 login page', async () => {
        const res = await request(app).get('/admin/login');
        assert.equal(res.status, 200);
        assert.ok(res.text.includes('login') || res.text.includes('Login'));
    });

    it('POST /admin/login should fail with 400 if fields are missing', async () => {
        const res = await request(app)
            .post('/admin/login')
            .send({ username: '', password: '' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.errors);
    });

    it('POST /admin/login should reject incorrect password with 401 and log attempt', async () => {
        const res = await request(app)
            .post('/admin/login')
            .send({ username: adminUser, password: 'WrongPassword#123' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 401);
        assert.equal(res.body.error, 'Invalid credentials');

        // Verify audit log recorded failed attempt
        const [logs] = await db.query(
            "SELECT * FROM audit_logs WHERE action = 'ADMIN_LOGIN_FAILED' ORDER BY id DESC LIMIT 1"
        );
        assert.ok(logs.length > 0);
    });

    it('POST /admin/login should succeed with valid credentials and set admin_jwt cookie', async () => {
        const res = await request(app)
            .post('/admin/login')
            .send({ username: adminUser, password: adminPass })
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);
        assert.equal(res.body.redirect, '/admin/dashboard');

        // Check cookies for admin_jwt
        const cookies = res.headers['set-cookie'];
        assert.ok(cookies, 'Expected set-cookie header');
        const jwtCookie = cookies.find(c => c.startsWith('admin_jwt='));
        assert.ok(jwtCookie, 'Expected admin_jwt in cookies');
        assert.ok(jwtCookie.includes('HttpOnly'), 'admin_jwt must be HttpOnly');

        // Save cookie for subsequent authenticated tests
        authCookie = jwtCookie.split(';')[0];

        // Verify audit log recorded success
        const [logs] = await db.query(
            "SELECT * FROM audit_logs WHERE action = 'ADMIN_LOGIN_SUCCESS' AND user_identity = ? ORDER BY id DESC LIMIT 1",
            [adminUser]
        );
        assert.ok(logs.length > 0);
    });

    it('GET /admin/dashboard should redirect to /admin/login when unauthenticated', async () => {
        const res = await request(app).get('/admin/dashboard');
        assert.equal(res.status, 302);
        assert.ok(res.headers.location.includes('/admin/login'));
    });

    it('GET /admin/dashboard should succeed with 200 when authenticated via cookie', async () => {
        assert.ok(authCookie, 'authCookie must be set from previous test');
        const res = await request(app)
            .get('/admin/dashboard')
            .set('Cookie', authCookie);

        assert.equal(res.status, 200);
    });

    it('GET /admin/api/audit-logs should return audit logs when authenticated', async () => {
        const res = await request(app)
            .get('/admin/api/audit-logs?limit=10')
            .set('Cookie', authCookie)
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body));
        assert.ok(res.body.length > 0);
    });

    it('GET /admin/logout should clear cookie and redirect', async () => {
        const res = await request(app)
            .get('/admin/logout')
            .set('Cookie', authCookie);

        assert.equal(res.status, 302);
        assert.ok(res.headers.location.includes('/admin/login'));
        const cookies = res.headers['set-cookie'];
        const cleared = cookies.find(c => c.startsWith('admin_jwt='));
        assert.ok(cleared.includes('Expires=') || cleared.includes('Max-Age=0'));
    });
});
