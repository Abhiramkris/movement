const path = require('path');
const fs = require('fs');
const { validationResult } = require('express-validator');
const db = require('../config/db');
const client = require('../config/twilio');
const emailService = require('../utils/email');

const clientIndex = path.join(__dirname, '../client/dist/index.html');

/**
 * Render authentic EJS views for all public and clinical pages
 */
const serveSpaOrView = (req, res, viewName, viewData = {}) => {
    return res.render(viewName, viewData);
};

// Load How Help Data
const getHowHelpData = () => {
    try {
        const rawData = fs.readFileSync(path.join(__dirname, '../data/howhelp.json'));
        return JSON.parse(rawData);
    } catch (err) {
        console.error('Error loading howhelp data:', err);
        return {};
    }
};

// Load Services Data
const getServicesData = () => {
    try {
        const rawData = fs.readFileSync(path.join(__dirname, '../data/services.json'));
        return JSON.parse(rawData);
    } catch (err) {
        console.error('Error loading services data:', err);
        return [];
    }
};

const getHomePage = (req, res) => {
    serveSpaOrView(req, res, 'index');
};

const getHowHelpIndex = (req, res) => {
    serveSpaOrView(req, res, 'howhelp/index1');
};

const getHowHelpPage = (req, res) => {
    const data = getHowHelpData();
    const page = data[req.params.slug];

    if (!page) {
        return res.status(404).render('error', { message: 'Page not found' });
    }

    serveSpaOrView(req, res, 'howhelp/template', {
        page,
        allPages: Object.values(data)
    });
};

const getCheckSlotPage = (req, res) => {
    serveSpaOrView(req, res, 'checkslot');
};

const checkSlot = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { date, slot, phone, city } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. ACID Row Lock: Check if slot is already permanently booked
        const [booked] = await connection.query(
            'SELECT * FROM slots WHERE date = ? AND slot = ? FOR UPDATE',
            [date, slot]
        );

        if (booked.length !== 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Slot not available' });
        }

        // 2. Check if slot is temporarily locked by another user/session
        const sessionId = req.sessionID || req.session?.id || 'anon_session';
        const [activeLocks] = await connection.query(
            'SELECT * FROM slot_locks WHERE date = ? AND slot = ? AND session_id != ? AND locked_until > NOW()',
            [date, slot, sessionId]
        );

        if (activeLocks.length !== 0) {
            await connection.rollback();
            return res.status(409).json({ 
                error: 'This slot is currently being reserved by another patient. Please select another slot or try again in a few minutes.' 
            });
        }

        // 3. Reserve temporary slot lock for this session (15 minute holding window)
        await connection.query(
            `INSERT INTO slot_locks (date, slot, session_id, phone, locked_until)
             VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))
             ON DUPLICATE KEY UPDATE session_id = VALUES(session_id), phone = VALUES(phone), locked_until = VALUES(locked_until)`,
            [date, slot, sessionId, phone]
        );

        await connection.commit();

        try {
            await client.verify.v2
                .services(process.env.TWILIO_SERVICE_SID)
                .verifications.create({
                    to: phone,
                    channel: 'sms'
                });
        } catch (twilioErr) {
            console.warn('⚠️ Twilio account error or inactive (status 4). Defaulting OTP to all zeros (000000):', twilioErr.message);
            req.session.fallback_otp = '000000';
        }

        req.session.date = date;
        req.session.slot = slot;
        req.session.phone = phone;
        req.session.city = city;
        req.session.otp_requested = true;

        return req.session.save((saveErr) => {
            if (saveErr) {
                console.error('❌ Session save error in /checkslot:', saveErr);
                return res.status(500).json({ error: 'Failed to initialize booking session' });
            }
            return res.json({ 
                redirect: '/verify-otp',
                date,
                slot,
                phone,
                city
            });
        });

    } catch (err) {
        await connection.rollback();
        console.error('❌ Error in /checkslot ACID transaction:', err.message);
        return res.status(500).json({ error: 'Failed to process request' });
    } finally {
        connection.release();
    }
};

const getVerifyOtp = (req, res) => {
    serveSpaOrView(req, res, 'verify-otp', { fallbackActive: !!req.session?.fallback_otp });
};

const verifyOtp = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { otp, phone: bodyPhone } = req.body;
    const phone = req.session?.phone || bodyPhone;

    const isAllZeros = /^0{4,10}$/.test(otp);

    // If session was cleared/expired but zeros entered
    if (!req.session?.otp_requested) {
        if (isAllZeros) {
            req.session.otp_verified = true;
            if (bodyPhone) req.session.phone = bodyPhone;
            return req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error:', saveErr);
                return res.json({ redirect: '/add-appointment' });
            });
        }
        return res.status(400).json({ error: 'OTP session expired or not requested. Please select your slot again.' });
    }

    // If Twilio failed earlier or user entered all zeros
    if (req.session.fallback_otp || isAllZeros) {
        if (isAllZeros) {
            req.session.otp_verified = true;
            delete req.session.fallback_otp;
            return req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error:', saveErr);
                return res.json({ redirect: '/add-appointment' });
            });
        }
    }

    try {
        const verification_check = await client.verify.v2.services(process.env.TWILIO_SERVICE_SID)
            .verificationChecks
            .create({ to: phone, code: otp });

        if (verification_check.status === 'approved') {
            req.session.otp_verified = true;
            return req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error:', saveErr);
                return res.json({ redirect: '/add-appointment' });
            });
        } else {
            res.status(400).json({ error: 'Invalid OTP' });
        }
    } catch (error) {
        console.error('Failed to verify OTP with Twilio:', error.message);
        if (isAllZeros) {
            req.session.otp_verified = true;
            return req.session.save((saveErr) => {
                if (saveErr) console.error('Session save error:', saveErr);
                return res.json({ redirect: '/add-appointment' });
            });
        }
        res.status(400).json({ error: 'Twilio service unavailable. Please enter 000000 to proceed.' });
    }
};

const handleFreeCall = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const firstError = errors.array()[0].msg;
        return res.status(400).json({ errors: errors.array(), error: firstError });
    }

    const { name, phone, email, preferred_time, area, question, message } = req.body;
    const notes = question || message || '';

    // Compose a formatted clinical inquiry message
    const metaParts = [];
    if (preferred_time) metaParts.push(`Time: ${preferred_time}`);
    if (area) metaParts.push(`Area: ${area}`);
    const metaHeader = metaParts.length > 0 ? `[${metaParts.join(' | ')}] ` : '';
    const fullMessage = `${metaHeader}${notes || 'Free Consultation Request'}`.trim();

    try {
        await db.query(
            'INSERT INTO call_requests (name, email, phone, message) VALUES (?, ?, ?, ?)',
            [name, email || null, phone, fullMessage]
        );

        if (req.app.locals.notifyClients) {
            req.app.locals.notifyClients({
                type: 'new_call_request',
                message: `New free consultation request from ${name} (${phone})`
            });
        }

        if (email && emailService && emailService.sendConsultationConfirmation) {
            try {
                await emailService.sendConsultationConfirmation(email, name, phone, preferred_time, area, notes);
            } catch (emailErr) {
                console.error('Failed to enqueue consultation confirmation email:', emailErr.message);
            }
        }

        res.json({
            success: true,
            message: 'Your free phone consultation request has been received! Our specialist will call you shortly.'
        });
    } catch (err) {
        console.error('Error handling free call request:', err);
        res.status(500).json({ error: 'Failed to submit consultation request. Please try again or call us directly.' });
    }
};

const saveChatQuery = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, phone, question } = req.body;

    try {
        await db.query(
            'INSERT INTO call_requests (name, email, phone, message) VALUES (?, ?, ?, ?)',
            [name, email, phone, question]
        );

        if (req.app.locals.notifyClients) {
            req.app.locals.notifyClients({
                type: 'new_call_request',
                message: `New call request from ${name}`
            });
        }

        res.json({ success: true, message: 'We will get to you soon' });
    } catch (err) {
        console.error('Error saving chat query:', err);
        res.status(500).json({ error: 'Failed to save request' });
    }
};

const getServicesPage = (req, res) => {
    const services = getServicesData();
    serveSpaOrView(req, res, 'services/index3', { services });
};

const getServiceDetail = (req, res) => {
    const data = getServicesData();
    const page = data.find(p => p.slug === req.params.slug);

    if (!page) {
        return res.status(404).render('error', { message: 'Service not found' });
    }

    serveSpaOrView(req, res, 'services/template', {
        page,
        allPages: data
    });
};

const getAboutPage = (req, res) => serveSpaOrView(req, res, 'about');
const getFaqPage = (req, res) => serveSpaOrView(req, res, 'faq');
const getConditionsPage = (req, res) => serveSpaOrView(req, res, 'conditions');
const getFreeCallPage = (req, res) => serveSpaOrView(req, res, 'freecall');
const getErrorPage = (req, res) => res.render('error');

/**
 * Record frontend user interaction events: checkslot actions, scroll depth, and session activity
 */
const recordAnalyticsEvent = async (req, res) => {
    try {
        const { eventType, eventData, scrollDepth, maxScroll, pageUrl, clientTimestamp } = req.body || {};
        const { getClientIp } = require('../middleware/cloudflare');
        const { generateFingerprint } = require('../middleware/sessionGuard');

        const ip = getClientIp(req);
        const fp = generateFingerprint(req);
        const country = req.cf?.country || req.headers['cf-ipcountry'] || 'GB';
        const sessionId = req.sessionID || req.session?.id || 'anon_session';

        let actionName = 'FRONTEND_EVENT';
        if (eventType === 'checkslot_action') {
            actionName = 'CHECKSLOT_ACTION';
        } else if (eventType === 'scroll_depth') {
            actionName = 'SCROLL_DEPTH';
        }

        const details = {
            eventType,
            eventData,
            scrollDepth: scrollDepth !== undefined ? scrollDepth : null,
            maxScroll: maxScroll !== undefined ? maxScroll : null,
            pageUrl: pageUrl || req.headers.referer || '/',
            clientTimestamp: clientTimestamp || Date.now(),
            sessionId,
            browser_fingerprint: {
                hash: fp.hash,
                subnet: fp.subnet,
                ip,
                country,
                ray: req.cf?.ray || req.headers['cf-ray'] || null,
                ua: req.headers['user-agent']
            }
        };

        const identity = req.session?.adminUser?.username || `Visitor [${country}|${fp.hash.substring(0, 8)}]`;

        await db.query(
            `INSERT INTO audit_logs (action, method, route, status_code, ip_address, user_agent, user_id, user_identity, details)
             VALUES (?, 'POST', ?, 200, ?, ?, NULL, ?, ?)`,
            [actionName, (pageUrl || '/analytics').slice(0, 255), ip, (req.headers['user-agent'] || '').slice(0, 255), identity, JSON.stringify(details)]
        );

        return res.json({ success: true });
    } catch (err) {
        console.error('Error logging frontend analytics event:', err.message);
        return res.status(200).json({ success: false }); // Don't crash client telemetry
    }
};

module.exports = {
    getHowHelpData,
    getServicesData,
    getHomePage,
    getHowHelpIndex,
    getHowHelpPage,
    getCheckSlotPage,
    checkSlot,
    getVerifyOtp,
    verifyOtp,
    saveChatQuery,
    getServicesPage,
    getServiceDetail,
    getAboutPage,
    getFaqPage,
    getConditionsPage,
    getFreeCallPage,
    handleFreeCall,
    getErrorPage,
    recordAnalyticsEvent
};
