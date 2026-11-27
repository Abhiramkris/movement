const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../../config/db');
const { logSecurityEvent, auditLogger } = require('../../middleware/auditLogger');

describe('Unit: Audit Logger System', () => {

    it('should export auditLogger middleware function', () => {
        assert.equal(typeof auditLogger, 'function');
    });

    it('should successfully record a security event into audit_logs table', async () => {
        const testAction = 'UNIT_TEST_EVENT';
        await logSecurityEvent({
            action: testAction,
            statusCode: 200,
            username: 'test_runner',
            details: { test: true, timestamp: Date.now() }
        });

        const [rows] = await db.query(
            'SELECT * FROM audit_logs WHERE action = ? ORDER BY id DESC LIMIT 1',
            [testAction]
        );

        assert.ok(rows.length > 0);
        assert.equal(rows[0].action, testAction);
        assert.equal(rows[0].user_identity, 'test_runner');
        assert.equal(rows[0].status_code, 200);

        // Cleanup test row
        await db.query('DELETE FROM audit_logs WHERE id = ?', [rows[0].id]);
    });
});
