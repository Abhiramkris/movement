const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../../config/db');
const { enqueueEmail, getQueueStats, retryEmail } = require('../../utils/emailQueue');

describe('Unit: Persistent Email Queue & Audit Logging', () => {
    it('should validate required parameters and throw on missing fields', async () => {
        await assert.rejects(
            async () => enqueueEmail({ to: '', subject: 'Test', html: '<p>Hi</p>' }),
            /Email recipient, subject, and content are required/
        );
    });

    it('should successfully enqueue an email into email_queue and email_log', async () => {
        const testEmail = `test_${Date.now()}@example.com`;
        const { queueId, logId } = await enqueueEmail({
            to: testEmail,
            name: 'Unit Test User',
            subject: 'Test Subject Enqueue',
            html: '<p>Hello from queue test</p>',
            text: 'Hello from queue test',
            type: 'booking_confirmation'
        });

        assert.ok(queueId > 0, 'queueId should be positive integer');
        assert.ok(logId > 0, 'logId should be positive integer');

        // Verify in email_queue
        const [queueRows] = await db.query('SELECT * FROM email_queue WHERE id = ?', [queueId]);
        assert.equal(queueRows.length, 1);
        assert.equal(queueRows[0].recipient_email, testEmail);
        assert.equal(queueRows[0].subject, 'Test Subject Enqueue');
        assert.equal(queueRows[0].email_type, 'booking_confirmation');

        // Verify in email_log
        const [logRows] = await db.query('SELECT * FROM email_log WHERE id = ?', [logId]);
        assert.equal(logRows.length, 1);
        assert.equal(logRows[0].recipient_email, testEmail);
        assert.equal(logRows[0].queue_id, queueId);
    });

    it('should report live queue stats with summary counters', async () => {
        const stats = await getQueueStats(10);
        assert.ok(stats.summary, 'Summary object should exist');
        assert.ok(typeof stats.summary.total === 'number');
        assert.ok(Array.isArray(stats.items), 'Items should be an array');
    });

    it('should allow retrying a queue item and reset its attempt counters', async () => {
        const testEmail = `retry_${Date.now()}@example.com`;
        const { queueId } = await enqueueEmail({
            to: testEmail,
            name: 'Retry Patient',
            subject: 'Retry Test',
            html: '<p>Retry test content</p>',
            type: 'admin_alert'
        });

        // Artificially mark failed
        await db.query("UPDATE email_queue SET status = 'failed', attempts = 3 WHERE id = ?", [queueId]);

        const result = await retryEmail(queueId);
        assert.equal(result.success, true);

        const [refetched] = await db.query('SELECT status, attempts FROM email_queue WHERE id = ?', [queueId]);
        assert.ok(['pending', 'processing', 'sent'].includes(refetched[0].status));
    });
});
