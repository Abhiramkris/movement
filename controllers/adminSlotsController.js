const db = require('../config/db');
const { logSecurityEvent } = require('../middleware/auditLogger');
const { normalizePhone } = require('../utils/helpers');

const STANDARD_SLOTS = [
    { id: 'slot1', label: '10:00 AM - 11:00 AM', time: '10:00 AM', period: 'Morning' },
    { id: 'slot2', label: '11:00 AM - 12:00 PM', time: '11:00 AM', period: 'Morning' },
    { id: 'slot3', label: '12:00 PM - 01:00 PM', time: '12:00 PM', period: 'Afternoon' },
    { id: 'slot_custom_1', label: '02:00 PM - 03:00 PM', time: '02:00 PM', period: 'Afternoon' },
    { id: 'slot4', label: '04:30 PM - 05:30 PM', time: '04:30 PM', period: 'Evening' },
    { id: 'slot5', label: '05:00 PM - 06:00 PM', time: '05:00 PM', period: 'Evening' },
    { id: 'slot6', label: '06:15 PM - 07:15 PM', time: '06:15 PM', period: 'Evening' }
];

function normalizeSlotKey(slot) {
    if (!slot) return '';
    const clean = String(slot).trim().toLowerCase();
    if (clean === 'slot1' || clean.includes('10:00')) return 'slot1';
    if (clean === 'slot2' || clean.includes('11:00')) return 'slot2';
    if (clean === 'slot3' || clean.includes('12:00')) return 'slot3';
    if (clean.includes('02:00') || clean.includes('2:00')) return 'slot_custom_1';
    if (clean === 'slot4' || clean.includes('04:30') || clean.includes('4:30')) return 'slot4';
    if (clean === 'slot5' || clean.includes('05:00') || clean.includes('5:00')) return 'slot5';
    if (clean === 'slot6' || clean.includes('06:15') || clean.includes('6:15')) return 'slot6';
    return clean;
}

const getSlotsForDate = async (req, res) => {
    try {
        const targetDate = req.query.date ? req.query.date.trim() : new Date().toISOString().split('T')[0];

        // 1. Fetch blocked/booked slots from slots table
        const [slotsInDb] = await db.query(
            'SELECT * FROM slots WHERE date = ?',
            [targetDate]
        );

        // 2. Fetch approved appointments for that date
        const [approvedList] = await db.query(
            "SELECT id, name, phone, email, address, city, slot, status FROM approved_appointments WHERE date = ? AND status != 'cancelled'",
            [targetDate]
        );

        // 3. Fetch pending requests
        const [pendingList] = await db.query(
            "SELECT id, name, phone, email, address, city, slot FROM appointments WHERE date = ?",
            [targetDate]
        );

        // 4. Fetch active temporary slot locks
        const [activeLocks] = await db.query(
            'SELECT * FROM slot_locks WHERE date = ? AND locked_until > NOW()',
            [targetDate]
        );

        // Build Slot Map
        const slotsMap = new Map();

        // Initialize standard slots
        STANDARD_SLOTS.forEach(s => {
            slotsMap.set(s.id, {
                slotId: s.id,
                label: s.label,
                time: s.time,
                period: s.period,
                status: 'available', // default
                appointment: null,
                isCustom: false
            });
        });

        // Overlay approved appointments
        approvedList.forEach(app => {
            const key = normalizeSlotKey(app.slot);
            if (!slotsMap.has(key)) {
                // Custom slot
                slotsMap.set(key, {
                    slotId: key,
                    label: app.slot,
                    time: app.slot,
                    period: 'Custom',
                    status: 'booked',
                    appointment: app,
                    isCustom: true
                });
            } else {
                const s = slotsMap.get(key);
                s.status = 'booked';
                s.appointment = app;
            }
        });

        // Overlay pending requests
        pendingList.forEach(app => {
            const key = normalizeSlotKey(app.slot);
            if (slotsMap.has(key)) {
                const s = slotsMap.get(key);
                if (s.status !== 'booked') {
                    s.status = 'pending';
                    s.appointment = { ...app, isPending: true };
                }
            }
        });

        // Overlay active locks
        activeLocks.forEach(lock => {
            const key = normalizeSlotKey(lock.slot);
            if (slotsMap.has(key)) {
                const s = slotsMap.get(key);
                if (s.status === 'available') {
                    s.status = 'locked';
                    s.lockedUntil = lock.locked_until;
                }
            }
        });

        // Overlay admin blocked slots
        slotsInDb.forEach(dbSlot => {
            const key = normalizeSlotKey(dbSlot.slot);
            if (slotsMap.has(key)) {
                const s = slotsMap.get(key);
                if (s.status === 'available') {
                    s.status = 'blocked';
                    s.dbSlotId = dbSlot.id;
                }
            } else {
                slotsMap.set(key, {
                    slotId: key,
                    label: dbSlot.slot,
                    time: dbSlot.slot,
                    period: 'Custom',
                    status: 'blocked',
                    appointment: null,
                    dbSlotId: dbSlot.id,
                    isCustom: true
                });
            }
        });

        const slotList = Array.from(slotsMap.values());

        // Calculate summary counts
        const summary = {
            total: slotList.length,
            available: slotList.filter(s => s.status === 'available').length,
            booked: slotList.filter(s => s.status === 'booked').length,
            blocked: slotList.filter(s => s.status === 'blocked').length,
            pending: slotList.filter(s => s.status === 'pending').length,
            locked: slotList.filter(s => s.status === 'locked').length
        };

        res.json({
            success: true,
            date: targetDate,
            slots: slotList,
            summary
        });
    } catch (err) {
        console.error('Error fetching slots for date:', err);
        res.status(500).json({ error: 'Database error fetching slot matrix' });
    }
};

const addSlot = async (req, res) => {
    const { date, slot, type = 'book', patient = {} } = req.body;

    if (!date || !date.trim()) {
        return res.status(400).json({ error: 'Date is required (YYYY-MM-DD)' });
    }
    if (!slot || !slot.trim()) {
        return res.status(400).json({ error: 'Slot identifier or time label is required' });
    }

    const cleanDate = date.trim();
    const cleanSlot = slot.trim();

    try {
        if (type === 'block') {
            // Admin blocks this slot so patients cannot book it
            await db.query(
                'INSERT IGNORE INTO slots (date, slot) VALUES (?, ?)',
                [cleanDate, cleanSlot]
            );

            // Clear any temporary holds
            await db.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [cleanDate, cleanSlot]).catch(() => {});

            if (req.user || req.session?.adminUsername) {
                await logSecurityEvent({ req, action: 'ADMIN_SLOT_BLOCKED', details: { date: cleanDate, slot: cleanSlot } });
            }

            return res.json({
                success: true,
                message: `Slot ${cleanSlot} on ${cleanDate} has been blocked and marked unavailable.`
            });
        }

        if (type === 'open' || type === 'available') {
            // Admin frees/opens the slot
            await db.query('DELETE FROM slots WHERE date = ? AND slot = ?', [cleanDate, cleanSlot]);
            await db.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [cleanDate, cleanSlot]);

            if (req.user || req.session?.adminUsername) {
                await logSecurityEvent({ req, action: 'ADMIN_SLOT_OPENED', details: { date: cleanDate, slot: cleanSlot } });
            }

            return res.json({
                success: true,
                message: `Slot ${cleanSlot} on ${cleanDate} is now open and available for patients.`
            });
        }

        // Direct Booking by Admin for a Patient
        const patientName = patient.name ? patient.name.trim() : '';
        const rawPhone = patient.phone ? patient.phone.trim() : '';

        if (!patientName) {
            return res.status(400).json({ error: 'Patient name is required to book a slot' });
        }
        if (!rawPhone) {
            return res.status(400).json({ error: 'Patient phone number is required to book a slot' });
        }

        const patientPhone = normalizePhone(rawPhone) || rawPhone;
        const patientEmail = patient.email ? patient.email.trim() : null;
        const patientAddress = patient.address ? patient.address.trim() : 'Admin Clinic Booking';
        const patientCity = patient.city ? patient.city.trim() : 'Maidenhead';

        // Check if already booked in approved_appointments
        const [existing] = await db.query(
            "SELECT id FROM approved_appointments WHERE date = ? AND slot = ? AND status != 'cancelled'",
            [cleanDate, cleanSlot]
        );
        if (existing.length > 0) {
            return res.status(409).json({ error: 'This slot already has an approved appointment.' });
        }

        // Insert into approved_appointments
        const [insertResult] = await db.query(
            `INSERT INTO approved_appointments (name, phone, email, address, city, date, slot, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
            [patientName, patientPhone, patientEmail, patientAddress, patientCity, cleanDate, cleanSlot]
        );

        // Reserve in slots table
        await db.query(
            'INSERT IGNORE INTO slots (date, slot) VALUES (?, ?)',
            [cleanDate, cleanSlot]
        );

        // Clear temporary slot locks
        await db.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [cleanDate, cleanSlot]).catch(() => {});

        if (req.user || req.session?.adminUsername) {
            await logSecurityEvent({
                req,
                action: 'ADMIN_APPOINTMENT_CREATED',
                details: {
                    appointmentId: insertResult.insertId,
                    name: patientName,
                    phone: patientPhone,
                    date: cleanDate,
                    slot: cleanSlot
                }
            });
        }

        res.json({
            success: true,
            message: `Appointment confirmed and slot booked for ${patientName} on ${cleanDate} (${cleanSlot}).`,
            appointmentId: insertResult.insertId
        });
    } catch (err) {
        console.error('Error adding slot:', err);
        res.status(500).json({ error: 'Database error saving slot' });
    }
};

const deleteOrReleaseSlot = async (req, res) => {
    const { date, slot, cancelAppointment = false } = req.body;

    if (!date || !slot) {
        return res.status(400).json({ error: 'Date and slot are required' });
    }

    const cleanDate = date.trim();
    const cleanSlot = slot.trim();

    try {
        // Delete from slots table
        await db.query('DELETE FROM slots WHERE date = ? AND (slot = ? OR slot = ?)', [cleanDate, cleanSlot, normalizeSlotKey(cleanSlot)]);
        // Delete from slot_locks table
        await db.query('DELETE FROM slot_locks WHERE date = ? AND (slot = ? OR slot = ?)', [cleanDate, cleanSlot, normalizeSlotKey(cleanSlot)]);

        if (cancelAppointment) {
            await db.query(
                `UPDATE approved_appointments SET status = 'cancelled' WHERE date = ? AND (slot = ? OR slot = ?)`,
                [cleanDate, cleanSlot, normalizeSlotKey(cleanSlot)]
            );
        }

        if (req.user || req.session?.adminUsername) {
            await logSecurityEvent({ req, action: 'ADMIN_SLOT_RELEASED', details: { date: cleanDate, slot: cleanSlot } });
        }

        res.json({
            success: true,
            message: `Slot ${cleanSlot} on ${cleanDate} has been freed and is now available.`
        });
    } catch (err) {
        console.error('Error releasing slot:', err);
        res.status(500).json({ error: 'Database error releasing slot' });
    }
};

module.exports = {
    STANDARD_SLOTS,
    getSlotsForDate,
    addSlot,
    deleteOrReleaseSlot
};
