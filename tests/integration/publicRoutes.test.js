const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.NODE_ENV = 'test';
const app = require('../../app');
const db = require('../../config/db');

describe('Integration: Public Web Routes', () => {

    it('GET / should return 200 with homepage HTML', async () => {
        const res = await request(app).get('/');
        assert.equal(res.status, 200);
        assert.ok(res.text.includes('Movement Science'));
    });

    it('GET /services should return 200 with services page', async () => {
        const res = await request(app).get('/services');
        assert.equal(res.status, 200);
    });

    it('GET /about should return 200 with about page', async () => {
        const res = await request(app).get('/about');
        assert.equal(res.status, 200);
    });

    it('GET /faq should return 200 with FAQs', async () => {
        const res = await request(app).get('/faq');
        assert.equal(res.status, 200);
    });

    it('GET /conditions should return 200 with conditions page', async () => {
        const res = await request(app).get('/conditions');
        assert.equal(res.status, 200);
    });

    it('GET /checkslot should return 200 with booking form', async () => {
        const res = await request(app).get('/checkslot');
        assert.equal(res.status, 200);
        assert.ok(res.text.includes('Check Slots'));
    });

    it('GET /freecall should return 200 with consultation form', async () => {
        const res = await request(app).get('/freecall');
        assert.equal(res.status, 200);
    });

    it('GET /unknown-path-should-404 should return 404', async () => {
        const res = await request(app).get('/unknown-path-should-404');
        assert.equal(res.status, 404);
    });

    it('POST /checkslot with invalid date/phone should fail validation', async () => {
        const res = await request(app)
            .post('/checkslot')
            .send({ date: 'invalid-date', slot: '', phone: '123' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.errors);
    });

    it('POST /checkslot should fall back gracefully when Twilio is inactive and verify with 000000', async () => {
        await db.query("DELETE FROM slot_locks WHERE date = '2026-12-25'");
        await db.query("DELETE FROM slots WHERE date = '2026-12-25'");

        const agent = request.agent(app);

        const checkslotRes = await agent
            .post('/checkslot')
            .send({
                date: '2026-12-25',
                slot: '10:00 AM',
                phone: '+447930167674',
                city: 'Maidenhead'
            })
            .set('Accept', 'application/json');

        assert.equal(checkslotRes.status, 200);
        assert.equal(checkslotRes.body.redirect, '/verify-otp');

        const verifyRes = await agent
            .post('/verify-otp')
            .send({ otp: '000000' })
            .set('Accept', 'application/json');

        assert.equal(verifyRes.status, 200);
        assert.equal(verifyRes.body.redirect, '/add-appointment');
    });

    it('POST /save-chat-query should validate and reject empty required fields', async () => {
        const res = await request(app)
            .post('/save-chat-query')
            .send({ name: '', email: 'not-an-email', phone: '', question: '' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.errors);
    });
});
