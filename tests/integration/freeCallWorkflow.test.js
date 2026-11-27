const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.NODE_ENV = 'test';
const app = require('../../app');
const db = require('../../config/db');

describe('Integration: Free Consultation Call Workflow (/freecall)', () => {
    const testPhone = '+447930112233';
    const testEmail = 'consult_test_patient@example.com';

    after(async () => {
        // Clean up test call_requests
        await db.query('DELETE FROM call_requests WHERE phone = ? OR email = ?', [testPhone, testEmail]);
    });

    it('GET /freecall should return 200 with modern consultation form UI', async () => {
        const res = await request(app).get('/freecall');
        assert.equal(res.status, 200);
        assert.ok(res.text.includes('Request Your Free 15-Minute Consultation'));
        assert.ok(res.text.includes('freeCallForm'));
        assert.ok(res.text.includes('Schedule Your Callback'));
    });

    it('GET /callus and /contactus should redirect to /freecall', async () => {
        const resCall = await request(app).get('/callus');
        assert.equal(resCall.status, 302);
        assert.equal(resCall.headers.location, '/freecall');

        const resContact = await request(app).get('/contactus');
        assert.equal(resContact.status, 302);
        assert.equal(resContact.headers.location, '/freecall');
    });

    it('POST /freecall should reject empty name with 400', async () => {
        const res = await request(app)
            .post('/freecall')
            .send({ name: '', phone: testPhone })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.error || res.body.errors);
    });

    it('POST /freecall should reject invalid phone format with 400', async () => {
        const res = await request(app)
            .post('/freecall')
            .send({ name: 'Test User', phone: 'not-a-phone' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.error || res.body.errors);
    });

    it('POST /freecall should reject invalid email format with 400', async () => {
        const res = await request(app)
            .post('/freecall')
            .send({ name: 'Test User', phone: testPhone, email: 'invalid-email-address' })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.error || res.body.errors);
    });

    it('POST /freecall should successfully record inquiry with minimal required fields (name & phone)', async () => {
        const res = await request(app)
            .post('/freecall')
            .send({
                name: 'Minimal Patient',
                phone: testPhone
            })
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);
        assert.ok(res.body.message.includes('free phone consultation request has been received'));

        // Verify in database
        const [rows] = await db.query(
            'SELECT * FROM call_requests WHERE phone = ? AND name = ? ORDER BY id DESC LIMIT 1',
            [testPhone, 'Minimal Patient']
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0].status, 'new');
    });

    it('POST /freecall should successfully record full inquiry and enqueue confirmation email', async () => {
        const res = await request(app)
            .post('/freecall')
            .send({
                name: 'Full Consultation Patient',
                phone: testPhone,
                email: testEmail,
                preferred_time: 'Morning (9:00 AM - 12:00 PM)',
                area: 'Maidenhead',
                question: 'Recovering from knee arthroscopy, experiencing mild stiffness.'
            })
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);

        // Verify in database with metadata
        const [rows] = await db.query(
            'SELECT * FROM call_requests WHERE email = ? ORDER BY id DESC LIMIT 1',
            [testEmail]
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0].name, 'Full Consultation Patient');
        assert.ok(rows[0].message.includes('Area: Maidenhead'));
        assert.ok(rows[0].message.includes('Time: Morning'));

        // Verify email queue has confirmation entry
        const [queuedEmails] = await db.query(
            'SELECT * FROM email_queue WHERE recipient_email = ? ORDER BY id DESC LIMIT 1',
            [testEmail]
        );
        assert.equal(queuedEmails.length, 1);
        assert.ok(queuedEmails[0].subject.includes('Free Phone Consultation'));
    });

    it('POST /freecall should sanitize XSS characters in input fields', async () => {
        const xssName = '<script>alert("xss")</script>Dr Test';
        const xssNote = '<img src=x onerror=alert(1)>Need rehab';

        const res = await request(app)
            .post('/freecall')
            .send({
                name: xssName,
                phone: testPhone,
                question: xssNote
            })
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);

        const [rows] = await db.query(
            'SELECT * FROM call_requests WHERE phone = ? ORDER BY id DESC LIMIT 1',
            [testPhone]
        );
        assert.ok(!rows[0].name.includes('<script>'));
        assert.ok(!rows[0].message.includes('<img'));
    });
});
