const rateLimit = require('express-rate-limit');
const { getClientIp } = require('./cloudflare');

const generalLimiter = rateLimit({
    windowMs: 40 * 60 * 1000, 
    max: 200, 
    message: 'Too many requests from this IP, please try again later.',
    keyGenerator: (req) => getClientIp(req),
    standardHeaders: true,
    legacyHeaders: false
});

const authLimiter = rateLimit({
    windowMs: 50 * 60 * 1000,
    max: 200, 
    message: 'Too many login attempts from this IP, please try again later.',
    keyGenerator: (req) => getClientIp(req),
    standardHeaders: true,
    legacyHeaders: false
});

// Strict OTP Rate Limiting
const otpLimiter = rateLimit({
    windowMs: 30 * 60 * 1000, // 30 minutes
    max: 10, 
    message: {
        error: 'Too many OTP requests. Please wait 10 minutes.'
    },
    keyGenerator: (req) => getClientIp(req),
    standardHeaders: true,
    legacyHeaders: false
});

module.exports = {
    generalLimiter,
    authLimiter,
    otpLimiter
};
