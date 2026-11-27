const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.NODE_ENV = 'test';
const app = require('../../app');
const db = require('../../config/db');

describe('Integration: End-to-End Booking Workflow (/checkslot -> /verify-otp -> /add-appointment -> /added)', () => {
    const testDate = '2029-05-18';
    const testSlot = 'slot2';
    const testPhone = '+447930998877';
    const testEmail = 'e2e_booking_patient@example.com';

    after(async () => {
        // Clean up test records
        await db.query('DELETE FROM slot_locks WHERE date = ?', [testDate]);
        await db.query('DELETE FROM slots WHERE date = ?', [testDate]);
        await db.query('DELETE FROM appointments WHERE date = ?', [testDate]);
        await db.query('DELETE FROM customers WHERE email = ?', [testEmail]);
        await db.query('DELETE FROM email_queue WHERE recipient_email = ?', [testEmail]);
    });

    it('Step 1: GET /checkslot should return 200 with redesigned booking page', async () => {
        const res = await request(app).get('/checkslot');
        assert.equal(res.status, 200);
        assert.ok(res.text.includes('Book Your Home Physiotherapy Visit'));
        assert.ok(res.text.includes('dateStrip'));
        assert.ok(res.text.includes('appointmentForm'));
    });

    it('Step 1 validation: POST /checkslot should reject invalid date or missing slot', async () => {
        const res = await request(app)
            .post('/checkslot')
            .send({ date: 'not-a-date', slot: '', phone: testPhone })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.errors);
    });

    it('Complete E2E Journey: Checkslot -> Verify OTP -> Add Appointment -> Success', async () => {
        const agent = request.agent(app);

        // 1. Submit slot reservation
        const resCheck = await agent
            .post('/checkslot')
            .send({
                date: testDate,
                slot: testSlot,
                phone: testPhone,
                city: 'Maidenhead'
            })
            .set('Accept', 'application/json');

        assert.equal(resCheck.status, 200);
        assert.equal(resCheck.body.redirect, '/verify-otp');

        // Confirm temporary lock was acquired in slot_locks
        const [locks] = await db.query(
            'SELECT * FROM slot_locks WHERE date = ? AND slot = ?',
            [testDate, testSlot]
        );
        assert.equal(locks.length, 1);
        assert.equal(locks[0].phone, testPhone);

        // 2. Render Verify OTP page
        const resOtpPage = await agent.get('/verify-otp');
        assert.equal(resOtpPage.status, 200);
        assert.ok(resOtpPage.text.includes('Verify Your Mobile Number'));

        // 3. Verify OTP with test fallback code 000000
        const resVerify = await agent
            .post('/verify-otp')
            .send({ otp: '000000' })
            .set('Accept', 'application/json');

        assert.equal(resVerify.status, 200);
        assert.equal(resVerify.body.redirect, '/add-appointment');

        // 4. Render Patient Details page
        const resApptPage = await agent.get('/add-appointment');
        assert.equal(resApptPage.status, 200);
        assert.ok(resApptPage.text.includes('Finalize Patient & Home Visit Details'));

        // 5. Finalize Appointment
        const resFinalize = await agent
            .post('/add-appointment')
            .send({
                name: 'Eleanor Vance',
                address: '42 Crescent Road, Maidenhead, SL6 2AA',
                email: testEmail
            })
            .set('Accept', 'application/json');

        assert.equal(resFinalize.status, 200);
        assert.equal(resFinalize.body.redirect, '/added');

        // 6. Verify appointment and customer created in database
        const [appts] = await db.query(
            'SELECT * FROM appointments WHERE date = ? AND slot = ?',
            [testDate, testSlot]
        );
        assert.equal(appts.length, 1);
        assert.equal(appts[0].name, 'Eleanor Vance');
        assert.equal(appts[0].city, 'Maidenhead');

        const [slots] = await db.query(
            'SELECT * FROM slots WHERE date = ? AND slot = ?',
            [testDate, testSlot]
        );
        assert.equal(slots.length, 1);

        // Temporary slot lock must be cleared
        const [remainingLocks] = await db.query(
            'SELECT * FROM slot_locks WHERE date = ? AND slot = ?',
            [testDate, testSlot]
        );
        assert.equal(remainingLocks.length, 0);

        // 7. Render Added / Success confirmation screen
        const resSuccess = await agent.get('/added');
        assert.equal(resSuccess.status, 200);
        assert.ok(resSuccess.text.includes('Appointment Scheduled!'));
    });

    it('Security Guard: POST /add-appointment without verified OTP must be rejected with 401', async () => {
        const unverifiedAgent = request.agent(app);
        const res = await unverifiedAgent
            .post('/add-appointment')
            .send({
                name: 'Unauthorized Patient',
                address: '10 High St',
                email: 'unauthorized@example.com'
            })
            .set('Accept', 'application/json');

        assert.equal(res.status, 401);
        assert.equal(res.body.error, 'Forbidden');
    });

    it('Conflict Guard: POST /checkslot for permanently booked slot should return 400', async () => {
        const agent = request.agent(app);
        const res = await agent
            .post('/checkslot')
            .send({
                date: testDate,
                slot: testSlot,
                phone: '+447999888777',
                city: 'Maidenhead'
            })
            .set('Accept', 'application/json');

        assert.equal(res.status, 400);
        assert.ok(res.body.error.includes('Slot not available'));
    });
});
