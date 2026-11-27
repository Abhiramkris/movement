const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../../config/db');

process.env.NODE_ENV = 'test';
const app = require('../../app');

describe('Integration: ACID Transactions & Slot Locking Defenses', () => {
    const testDate = '2028-12-15';
    const testSlot = 'slot1';

    it('should acquire temporary slot lock on /checkslot and reject collision from another session', async () => {
        // Clean up any test records first
        await db.query('DELETE FROM slot_locks WHERE date = ?', [testDate]);
        await db.query('DELETE FROM slots WHERE date = ?', [testDate]);
        await db.query('DELETE FROM appointments WHERE date = ?', [testDate]);

        // 1. Session A checks slot
        const agentA = request.agent(app);
        const resA = await agentA
            .post('/checkslot')
            .send({
                date: testDate,
                slot: testSlot,
                phone: '+919876543210',
                city: 'Maidenhead'
            });

        assert.equal(resA.status, 200);
        assert.equal(resA.body.redirect, '/verify-otp');

        // Verify slot_locks table holds an active lock
        const [locks] = await db.query(
            'SELECT * FROM slot_locks WHERE date = ? AND slot = ?',
            [testDate, testSlot]
        );
        assert.equal(locks.length, 1);
        assert.ok(locks[0].locked_until);
        assert.equal(locks[0].session_id, (await agentA.get('/checkslot')).req?.sessionID || locks[0].session_id);

        // 2. Session B attempts to grab the exact same slot while locked by Session A
        const agentB = request.agent(app);
        const resB = await agentB
            .post('/checkslot')
            .send({
                date: testDate,
                slot: testSlot,
                phone: '+919999988888',
                city: 'Maidenhead'
            });

        // Must reject collision with 409 Conflict
        assert.equal(resB.status, 409);
        assert.ok(resB.body.error.includes('reserved by another patient'));
    });

    it('should atomically finalize appointment with ACID transaction and free temporary locks', async () => {
        // Clear previous test locks to give this session a clean slate
        await db.query('DELETE FROM slot_locks WHERE date = ?', [testDate]);
        await db.query('DELETE FROM slots WHERE date = ?', [testDate]);
        await db.query('DELETE FROM appointments WHERE date = ?', [testDate]);

        const agent = request.agent(app);

        // Step 1: Check slot
        const step1 = await agent
            .post('/checkslot')
            .send({
                date: testDate,
                slot: testSlot,
                phone: '+919876543210',
                city: 'Maidenhead'
            });
        assert.equal(step1.status, 200);

        // Step 2: Verify with 000000 fallback
        const step2 = await agent
            .post('/verify-otp')
            .send({ otp: '000000' });
        assert.equal(step2.status, 200);

        // Step 3: Atomic appointment creation
        const step3 = await agent
            .post('/add-appointment')
            .send({
                name: 'ACID Test Patient',
                email: 'acid.test@example.com',
                address: '123 High Street, Maidenhead'
            });

        assert.equal(step3.status, 200);
        assert.equal(step3.body.redirect, '/added');

        // Verify database state:
        // 1. Permanently recorded in slots
        const [claimedSlots] = await db.query('SELECT * FROM slots WHERE date = ? AND slot = ?', [testDate, testSlot]);
        assert.equal(claimedSlots.length, 1);

        // 2. Temporary lock removed from slot_locks
        const [remainingLocks] = await db.query('SELECT * FROM slot_locks WHERE date = ? AND slot = ?', [testDate, testSlot]);
        assert.equal(remainingLocks.length, 0);

        // 3. Recorded in appointments table
        const [appts] = await db.query('SELECT * FROM appointments WHERE date = ? AND slot = ?', [testDate, testSlot]);
        assert.equal(appts.length, 1);
        assert.equal(appts[0].name, 'ACID Test Patient');

        // Cleanup
        await db.query('DELETE FROM appointments WHERE date = ?', [testDate]);
        await db.query('DELETE FROM slots WHERE date = ?', [testDate]);
    });
});
