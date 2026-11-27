const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhone } = require('../../utils/helpers');
const { generateRescheduleToken, verifyRescheduleToken } = require('../../utils/email');

describe('Unit: Helper Utilities', () => {
    describe('normalizePhone()', () => {
        it('should strip spaces, dashes, and parentheses', () => {
            assert.equal(normalizePhone('+44 7448-547747'), '+447448547747');
            assert.equal(normalizePhone('+91 98765-43210'), '+919876543210');
        });

        it('should format 10-digit phone with +91 country prefix', () => {
            assert.equal(normalizePhone('9876543210'), '+919876543210');
        });

        it('should preserve already formatted international numbers', () => {
            assert.equal(normalizePhone('+447930167674'), '+447930167674');
            assert.equal(normalizePhone('+919876543210'), '+919876543210');
        });

        it('should safely return null for empty or falsy inputs', () => {
            assert.equal(normalizePhone(''), null);
            assert.equal(normalizePhone(null), null);
            assert.equal(normalizePhone(undefined), null);
        });
    });

    describe('Reschedule JWT Token', () => {
        it('should successfully generate and verify valid token', () => {
            const token = generateRescheduleToken(42, 'approved_appointments', '+447930167674');
            assert.ok(typeof token === 'string' && token.length > 20);

            const decoded = verifyRescheduleToken(token);
            assert.ok(decoded);
            assert.equal(decoded.appointmentId, 42);
            assert.equal(decoded.table, 'approved_appointments');
            assert.equal(decoded.phone, '+447930167674');
        });

        it('should reject tampered or corrupted tokens', () => {
            const token = generateRescheduleToken(1, 'appointments', '+447930167674');
            const tampered = token.slice(0, -6) + 'xxxxxx';
            const decoded = verifyRescheduleToken(tampered);
            assert.equal(decoded, null);
        });

        it('should reject empty or null tokens', () => {
            assert.equal(verifyRescheduleToken(''), null);
            assert.equal(verifyRescheduleToken(null), null);
            assert.equal(verifyRescheduleToken(undefined), null);
        });
    });
});
