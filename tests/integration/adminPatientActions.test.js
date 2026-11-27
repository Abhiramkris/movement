const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../../config/db');

process.env.NODE_ENV = 'test';
const app = require('../../app');

describe('Integration: Admin Patient Management & Reschedule Workflows', () => {
    let authCookie = null;
    const adminUser = 'admin';
    const adminPass = 'MoveSci#2026!Admin';

    it('Authenticate as admin to acquire session/JWT cookie', async () => {
        const res = await request(app)
            .post('/admin/login')
            .send({ username: adminUser, password: adminPass })
            .set('Accept', 'application/json');

        assert.equal(res.status, 200);
        const cookies = res.headers['set-cookie'];
        assert.ok(cookies);
        const jwtCookie = cookies.find(c => c.startsWith('admin_jwt='));
        assert.ok(jwtCookie);
        authCookie = jwtCookie.split(';')[0];
    });

    it('GET /admin/api/past-visits should return paginated visits ordered latest first', async () => {
        const res = await request(app)
            .get('/admin/api/past-visits?page=1&limit=5')
            .set('Cookie', authCookie);

        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.visits));
        assert.ok(res.body.pagination);
        assert.equal(res.body.pagination.page, 1);
        assert.equal(res.body.pagination.limit, 5);
        assert.ok(typeof res.body.pagination.total === 'number');

        // Check latest first ordering
        if (res.body.visits.length > 1) {
            const date1 = new Date(res.body.visits[0].date).getTime();
            const date2 = new Date(res.body.visits[1].date).getTime();
            assert.ok(date1 >= date2, 'Visits must be ordered latest first (date DESC)');
        }
    });

    it('POST /admin/api/patients/:identifier/edit should reject missing name or invalid payload', async () => {
        const res = await request(app)
            .post('/admin/api/patients/test-phone/edit')
            .set('Cookie', authCookie)
            .send({ name: '', phone: '' });

        assert.equal(res.status, 400);
        assert.ok(res.body.error || res.body.errors);
    });

    it('POST /admin/api/patients/:identifier/edit should update patient details in database', async () => {
        const testPhone = '+919999988888';
        const uniqueName = 'Clinical Test Patient ' + Date.now();

        // Seed a temporary record in approved_appointments
        const [insertRes] = await db.query(
            "INSERT INTO approved_appointments (name, phone, email, address, city, date, slot, status) VALUES (?, ?, 'seed@test.com', '12 Test Lane', 'Maidenhead', '2026-11-20', 'slot1', 'completed')",
            [uniqueName, testPhone]
        );
        const tempId = insertRes.insertId;

        const updatedName = 'Updated Clinical Name';
        const updatedAddress = '99 High Street, Maidenhead';

        const updateRes = await request(app)
            .post(`/admin/api/patients/${encodeURIComponent(testPhone)}/edit`)
            .set('Cookie', authCookie)
            .send({
                name: updatedName,
                phone: testPhone,
                email: 'updated@test.com',
                address: updatedAddress,
                city: 'Maidenhead'
            });

        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.success, true);
        assert.equal(updateRes.body.patient.name, updatedName);

        // Verify database reflects the update
        const [rows] = await db.query(
            'SELECT * FROM approved_appointments WHERE id = ?',
            [tempId]
        );
        assert.equal(rows[0].name, updatedName);
        assert.equal(rows[0].address, updatedAddress);

        // Clean up
        await db.query('DELETE FROM approved_appointments WHERE id = ?', [tempId]);
    });

    it('POST /admin/api/appointments/:id/reschedule should reschedule visit and update slot', async () => {
        const testPhone = '+919999977777';

        // Seed record
        const [insertRes] = await db.query(
            "INSERT INTO approved_appointments (name, phone, email, address, city, date, slot, status) VALUES ('Reschedule Patient', ?, 'resched@test.com', '50 Royal Way', 'Windsor', '2026-11-21', 'slot2', 'scheduled')",
            [testPhone]
        );
        const apptId = insertRes.insertId;

        const newDate = '2026-11-29';
        const newSlot = '11:00 AM - 12:00 PM';

        const res = await request(app)
            .post(`/admin/api/appointments/${apptId}/reschedule`)
            .set('Cookie', authCookie)
            .send({
                newDate,
                newSlot
            });

        assert.equal(res.status, 200);
        assert.equal(res.body.success, true);

        // Verify update in DB
        const [rows] = await db.query(
            'SELECT * FROM approved_appointments WHERE id = ?',
            [apptId]
        );
        const formattedDate = new Date(rows[0].date).toISOString().split('T')[0];
        assert.equal(formattedDate, newDate);
        assert.equal(rows[0].slot, newSlot);

        // Clean up
        await db.query('DELETE FROM approved_appointments WHERE id = ?', [apptId]);
        await db.query('DELETE FROM slots WHERE date = ? AND slot = ?', [newDate, newSlot]).catch(() => {});
    });
});
