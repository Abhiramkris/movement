const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { generalLimiter, authLimiter, otpLimiter } = require('../../middleware/rateLimiter');

describe('Unit: Rate Limiter Middleware', () => {
    it('should export generalLimiter as an express middleware function', () => {
        assert.equal(typeof generalLimiter, 'function');
    });

    it('should export authLimiter as an express middleware function', () => {
        assert.equal(typeof authLimiter, 'function');
    });

    it('should export otpLimiter as an express middleware function', () => {
        assert.equal(typeof otpLimiter, 'function');
    });
});
