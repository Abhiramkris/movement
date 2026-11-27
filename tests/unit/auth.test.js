const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { requireAdmin } = require('../../middleware/auth');

describe('Unit: Auth Middleware (requireAdmin)', () => {
    const jwtSecret = process.env.JWT_SECRET || 'movement-science-jwt-secret-fallback';

    it('should allow access if req.session.isAdmin is true', async () => {
        const req = { session: { isAdmin: true, adminUser: { username: 'admin' } } };
        const res = {};
        await new Promise((resolve) => {
            requireAdmin(req, res, () => {
                assert.ok(req.adminUser);
                assert.equal(req.adminUser.username, 'admin');
                resolve();
            });
        });
    });

    it('should redirect HTML requests to /admin/login when unauthenticated', () => {
        let redirectedTo = null;
        const req = {
            session: {},
            cookies: {},
            headers: { accept: 'text/html' }
        };
        const res = {
            redirect: (url) => { redirectedTo = url; }
        };
        requireAdmin(req, res, () => {
            assert.fail('Should not call next()');
        });
        assert.equal(redirectedTo, '/admin/login');
    });

    it('should return 401 JSON when API client is unauthenticated', () => {
        let statusCode = null;
        let jsonResponse = null;
        const req = {
            session: {},
            cookies: {},
            headers: { accept: 'application/json' }
        };
        const res = {
            status: (code) => {
                statusCode = code;
                return {
                    json: (data) => { jsonResponse = data; }
                };
            }
        };
        requireAdmin(req, res, () => {
            assert.fail('Should not call next()');
        });
        assert.equal(statusCode, 401);
        assert.ok(jsonResponse && jsonResponse.error);
    });

    it('should authenticate via valid admin_jwt cookie', async () => {
        const token = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, jwtSecret, { expiresIn: '1h' });
        const req = {
            session: {},
            cookies: { admin_jwt: token },
            headers: {}
        };
        const res = { clearCookie: () => {} };
        await new Promise((resolve) => {
            requireAdmin(req, res, () => {
                assert.equal(req.session.isAdmin, true);
                assert.equal(req.adminUser.username, 'admin');
                resolve();
            });
        });
    });

    it('should authenticate via Bearer Authorization header', async () => {
        const token = jwt.sign({ id: 2, username: 'superadmin', role: 'superadmin' }, jwtSecret, { expiresIn: '1h' });
        const req = {
            session: {},
            cookies: {},
            headers: { authorization: `Bearer ${token}` }
        };
        const res = { clearCookie: () => {} };
        await new Promise((resolve) => {
            requireAdmin(req, res, () => {
                assert.equal(req.session.isAdmin, true);
                assert.equal(req.adminUser.username, 'superadmin');
                resolve();
            });
        });
    });

    it('should reject invalid or forged token', () => {
        let redirectedTo = null;
        let clearedCookie = null;
        const req = {
            session: {},
            cookies: { admin_jwt: 'forged.invalid.token' },
            headers: { accept: 'text/html' }
        };
        const res = {
            clearCookie: (cookie) => { clearedCookie = cookie; },
            redirect: (url) => { redirectedTo = url; }
        };
        requireAdmin(req, res, () => {
            assert.fail('Should not call next()');
        });
        assert.equal(redirectedTo, '/admin/login');
        assert.equal(clearedCookie, 'admin_jwt');
    });
});
