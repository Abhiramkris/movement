const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
const app = require('../../app');
const db = require('../../config/db');

describe('Integration: Security Defenses (XSS & URL / Table Tampering)', () => {
    let authCookie = null;
    const jwtSecret = process.env.JWT_SECRET || 'movement-science-jwt-secret-fallback';

    before(async () => {
        // Authenticate as admin to get auth cookie
        const res = await request(app)
            .post('/admin/login')
            .send({ username: 'admin', password: 'MoveSci#2026!Admin' })
            .set('Accept', 'application/json');

        const cookies = res.headers['set-cookie'];
        const jwtCookie = cookies.find(c => c.startsWith('admin_jwt='));
        authCookie = jwtCookie.split(';')[0];
    });

    describe('URL & Parameter Tampering Prevention', () => {
        it('should reject non-numeric appointment ID in notes update with 400', async () => {
            const res = await request(app)
                .post('/admin/api/appointment/evil-id/notes')
                .set('Cookie', authCookie)
                .send({ status: 'completed' })
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid appointment ID'));
        });

        it('should reject non-numeric appointment ID in /admin/approve with 400', async () => {
            const res = await request(app)
                .post('/admin/approve')
                .set('Cookie', authCookie)
                .send({ id: 'DROP TABLE appointments;' })
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid appointment ID'));
        });

        it('should reject non-numeric appointment ID in /admin/delete with 400', async () => {
            const res = await request(app)
                .post('/admin/delete')
                .set('Cookie', authCookie)
                .send({ id: '../../etc/passwd' })
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid appointment ID'));
        });

        it('should reject invalid non-numeric ID in /admin/call/status/:id with 400', async () => {
            const res = await request(app)
                .post('/admin/call/status/abc')
                .set('Cookie', authCookie)
                .send({ status: 'contacted' })
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid ID'));
        });

        it('should reject non-numeric ID in /admin/call/delete/:id with 400', async () => {
            const res = await request(app)
                .post('/admin/call/delete/-99')
                .set('Cookie', authCookie)
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid ID'));
        });

        it('should reject non-numeric ID in /admin/api/reschedule-requests/:id/approve with 400', async () => {
            const res = await request(app)
                .post('/admin/api/reschedule-requests/malicious_payload/approve')
                .set('Cookie', authCookie)
                .set('Accept', 'application/json');

            assert.equal(res.status, 400);
            assert.ok(res.body.error.includes('Invalid ID'));
        });
    });

    describe('Table Tampering Prevention', () => {
        it('should reject reschedule token targeting unauthorized table with 400', async () => {
            // Craft a forged token pointing to admin_users table
            const maliciousToken = jwt.sign(
                { appointmentId: 1, table: 'admin_users', phone: '+447930167674' },
                jwtSecret,
                { expiresIn: '1h' }
            );

            const res = await request(app).get(`/reschedule?token=${maliciousToken}`);
            assert.equal(res.status, 400);
            assert.ok(res.text.includes('Invalid appointment table'));
        });
    });

    describe('XSS Attack Neutralization', () => {
        it('should safely sanitize and escape HTML tags in public inquiries', async () => {
            const xssPayload = '<script>alert("XSS")</script><b>Test User</b>';
            const xssMessage = '<img src=x onerror=alert(document.cookie)> Hello doctor';

            const res = await request(app)
                .post('/save-chat-query')
                .send({
                    name: xssPayload,
                    email: 'xss-test@example.com',
                    phone: '+447930167674',
                    question: xssMessage
                })
                .set('Accept', 'application/json');

            assert.equal(res.status, 200);
            assert.equal(res.body.success, true);

            // Fetch stored record and verify script tags are escaped
            const [saved] = await db.query(
                'SELECT * FROM call_requests WHERE email = ? ORDER BY id DESC LIMIT 1',
                ['xss-test@example.com']
            );

            assert.ok(saved.length > 0);
            assert.ok(!saved[0].name.includes('<script>'), 'Unescaped <script> tag found in name');
            assert.ok(!saved[0].message.includes('<img'), 'Unescaped <img tag found in message');

            // Cleanup test record
            await db.query('DELETE FROM call_requests WHERE id = ?', [saved[0].id]);
        });
    });
});
