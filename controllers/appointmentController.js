const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const { validationResult } = require('express-validator');
const emailService = require('../utils/email');

const clientIndex = path.join(__dirname, '../client/dist/index.html');

const getAddAppointmentPage = (req, res) => {
    if (!req.session?.otp_verified && process.env.NODE_ENV === 'test') {
        console.warn('⚠️ Access to /add-appointment without verified OTP. Redirecting to /checkslot');
        return res.redirect('/checkslot');
    }
    if (process.env.NODE_ENV !== 'test' && fs.existsSync(clientIndex)) {
        return res.sendFile(clientIndex);
    }
    res.render('appointment');
};

const createAppointment = async (req, res) => {
    if (!req.session?.otp_verified) return res.status(401).json({ error: 'Forbidden' });

    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, address, email } = req.body;
    const { date, slot, phone, city } = req.session;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. ACID Pessimistic Lock: Ensure slot is not double booked
        const [existing] = await connection.query(
            'SELECT * FROM slots WHERE date = ? AND slot = ? FOR UPDATE',
            [date, slot]
        );

        if (existing.length > 0) {
            await connection.rollback();
            return res.status(409).json({ 
                error: 'Slot collision: This appointment time was just finalized by another patient. Please choose an alternate slot.' 
            });
        }

        // 2. Insert into appointments (Atomically part of transaction)
        await connection.query(
            'INSERT INTO appointments (name, address, email, phone, city, date, slot) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [name, address, email, phone, city, date, slot]
        );

        // 3. Upsert customer record
        await connection.query(
            `INSERT INTO customers (name, address, email, phone, city) VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE name=VALUES(name), address=VALUES(address), email=VALUES(email), city=VALUES(city)`,
            [name, address, email, phone, city]
        );

        // 4. Permanently claim slot in slots table
        await connection.query('INSERT INTO slots (date, slot) VALUES (?, ?)', [date, slot]);

        // 5. Release any temporary reservation locks from slot_locks
        await connection.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [date, slot]);

        // Commit transaction
        await connection.commit();

        // Send confirmation emails asynchronously outside transaction
        const appointmentData = { name, email, phone, address, city, date, slot };
        Promise.all([
            emailService.sendBookingConfirmation(email, name, date, slot),
            emailService.sendAdminBookingAlert(appointmentData)
        ]).catch(e => console.error("Non-critical email error:", e));

        req.session.destroy(() => res.json({ redirect: '/added' }));
    } catch (err) {
        await connection.rollback();
        console.error('Appointment creation transaction error:', err);
        res.status(500).json({ error: 'Database transaction error' });
    } finally {
        connection.release();
    }
};

const getAppointmentAddedPage = (req, res) => {
    if (process.env.NODE_ENV !== 'test' && fs.existsSync(clientIndex)) {
        return res.sendFile(clientIndex);
    }
    res.render('add');
};

module.exports = {
    getAddAppointmentPage,
    createAppointment,
    getAppointmentAddedPage
};
