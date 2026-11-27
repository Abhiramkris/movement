const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { otpLimiter } = require('../middleware/rateLimiter');

// Import Controllers
const publicController = require('../controllers/publicController');
const rescheduleController = require('../controllers/rescheduleController');

// Home & Static Information Pages
router.get('/', publicController.getHomePage);
router.get('/about', publicController.getAboutPage);
router.get('/faq', publicController.getFaqPage);
router.get('/conditions', publicController.getConditionsPage);
router.get('/freecall', publicController.getFreeCallPage);
router.post(
    '/freecall',
    otpLimiter,
    [
        body('name').trim().notEmpty().withMessage('Name is required').escape(),
        body('phone').trim().notEmpty().withMessage('Phone number is required').isMobilePhone('any').withMessage('Invalid phone number'),
        body('email').optional({ checkFalsy: true }).trim().isEmail().withMessage('Invalid email address').normalizeEmail(),
        body('preferred_time').optional().trim().escape(),
        body('area').optional().trim().escape(),
        body('question').optional().trim().escape(),
        body('message').optional().trim().escape()
    ],
    publicController.handleFreeCall
);
router.get('/callus', (req, res) => res.redirect('/freecall'));
router.get('/contactus', (req, res) => res.redirect('/freecall'));
router.get('/error', publicController.getErrorPage);

// Services
router.get('/services', publicController.getServicesPage);
router.get('/services/:slug', publicController.getServiceDetail);

// How We Help
router.get('/howhelp/index', publicController.getHowHelpIndex);
router.get('/howhelp/:slug', publicController.getHowHelpPage);

// Slot Checking & OTP Verification
router.get('/checkslot', publicController.getCheckSlotPage);

router.post(
    '/checkslot',
    otpLimiter,
    [
        body('date').isISO8601().withMessage('Invalid date format'),
        body('slot').notEmpty().withMessage('Slot is required'),
        body('phone').isMobilePhone('any').withMessage('Invalid phone number')
    ],
    publicController.checkSlot
);

router.get('/verify-otp', publicController.getVerifyOtp);

router.post(
    '/verify-otp',
    [
        body('otp').trim().isLength({ min: 4, max: 10 }).withMessage('Invalid OTP format')
    ],
    publicController.verifyOtp
);

// Call / Inquiry Submission
router.post('/save-chat-query',
    [
        body('name').trim().notEmpty().withMessage('Name is required').escape(),
        body('email').trim().isEmail().withMessage('Invalid email address').normalizeEmail(),
        body('phone').trim().isMobilePhone('any').withMessage('Invalid phone number'),
        body('question').trim().notEmpty().withMessage('Question/Message is required').escape()
    ],
    publicController.saveChatQuery
);

// Frontend Analytics: Checkslot interactions and Scroll Depth tracking
router.post('/api/analytics/event', publicController.recordAnalyticsEvent);

// Appointment Rescheduling (Patient self-service)
router.get('/reschedule', rescheduleController.getReschedulePage);

router.post('/reschedule',
    otpLimiter,
    [
        body('token').notEmpty(),
        body('requested_date').isISO8601().withMessage('Invalid date'),
        body('requested_slot').notEmpty().withMessage('Slot is required'),
        body('reason').trim().escape()
    ],
    rescheduleController.requestRescheduleOtp
);

router.post('/reschedule/verify',
    [
        body('otp').trim().isLength({ min: 4, max: 10 }).withMessage('Invalid OTP')
    ],
    rescheduleController.verifyRescheduleOtp
);

router.get('/reschedule-success', rescheduleController.getRescheduleSuccessPage);

module.exports = router;
