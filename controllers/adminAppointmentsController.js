const db = require('../config/db');
const { logSecurityEvent } = require('../middleware/auditLogger');
const { normalizePhone } = require('../utils/helpers');
const { validationResult } = require('express-validator');
const emailService = require('../utils/email');

const ALLOWED_APPT_TABLES = Object.freeze(['appointments', 'approved_appointments']);

const getDashboard = async (req, res) => {
    const filterDate = req.query.date || '';
    let query = 'SELECT * FROM appointments';
    const queryParams = [];

    if (filterDate) {
        query += ' WHERE date = ?';
        queryParams.push(filterDate);
    }

    try {
        const [results] = await db.query(query, queryParams);
        res.render('admin/dashboard', { appointments: results, filterDate });
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch appointments' });
    }
};

const getAppointmentsApi = async (req, res) => {
    try {
        const [pending] = await db.query('SELECT * FROM appointments ORDER BY date ASC, slot ASC');
        const [approved] = await db.query('SELECT * FROM approved_appointments ORDER BY date ASC, slot ASC');

        const pendingWithStatus = pending.map(a => ({ ...a, id: `req_${a.id}`, status: 'pending' }));
        const approvedWithStatus = approved.map(a => ({ ...a, id: `appt_${a.id}` }));

        const allAppointments = [...pendingWithStatus, ...approvedWithStatus];
        res.json(allAppointments);
    } catch (err) {
        console.error('Error fetching appointments API:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const deletePastAppointments = async (req, res) => {
    try {
        const [result] = await db.query('DELETE FROM appointments WHERE date < CURDATE()');
        res.json({ message: 'Success', deletedCount: result.affectedRows });
    } catch (err) {
        console.error('Error deleting past appointments:', err);
        res.status(500).json({ error: 'Database error while deleting past appointments' });
    }
};

const getPatientHistory = async (req, res) => {
    const { phone } = req.params;
    if (!phone) return res.status(400).json({ error: 'Phone number required' });

    try {
        const normalizedPhone = normalizePhone(phone);
        const [visits] = await db.query(
            'SELECT * FROM approved_appointments WHERE phone = ? ORDER BY date DESC',
            [normalizedPhone]
        );
        res.json(visits);
    } catch (err) {
        console.error('Error fetching patient history:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const updateAppointmentNotes = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id: rawId } = req.params;
    const { clinical_notes, status, date, slot } = req.body;
    console.log('Update Request:', { rawId, status, hasNotes: !!clinical_notes });

    try {
        let tableName = 'approved_appointments';
        let actualId = rawId;

        if (typeof rawId === 'string' && rawId.includes('req_')) {
            tableName = 'appointments';
            actualId = rawId.replace(/req_/g, '');
        } else if (typeof rawId === 'string' && rawId.includes('appt_')) {
            tableName = 'approved_appointments';
            actualId = rawId.replace(/appt_/g, '');
        }

        const parsedId = parseInt(actualId, 10);
        if (isNaN(parsedId) || parsedId <= 0) {
            return res.status(400).json({ error: 'Invalid appointment ID format' });
        }

        if (!ALLOWED_APPT_TABLES.includes(tableName)) {
            return res.status(400).json({ error: 'Invalid target table' });
        }

        let updateQuery = `UPDATE ${tableName} SET `;
        const queryParams = [];
        const updates = [];

        if (tableName === 'approved_appointments') {
            if (clinical_notes) {
                updates.push('clinical_notes = ?');
                queryParams.push(JSON.stringify(clinical_notes));
            }
            if (status) {
                updates.push('status = ?');
                queryParams.push(status);
            }
        }

        if (date) {
            updates.push('date = ?');
            queryParams.push(date);
        }
        if (slot) {
            updates.push('slot = ?');
            queryParams.push(slot);
        }

        if (updates.length === 0) return res.status(400).json({ error: 'No data to update' });

        updateQuery += updates.join(', ') + ' WHERE id = ?';
        queryParams.push(actualId);

        await db.query(updateQuery, queryParams);

        if (date || slot) {
            const [target] = await db.query(`SELECT name, email, date, slot FROM ${tableName} WHERE id = ?`, [actualId]);
            if (target && target[0] && target[0].email) {
                const appt = target[0];
                emailService.sendStatusUpdate(appt.email, appt.name, appt.date, appt.slot, 'rescheduled', {
                    id: actualId,
                    table: tableName,
                    phone: appt.phone || (target[0].phone)
                }).catch(e => console.error("Reschedule email err:", e));
            }
        }

        res.json({ message: 'Record updated successfully', type: tableName });
    } catch (err) {
        console.error('Error updating appointment notes:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const approveAppointment = async (req, res) => {
    let { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Missing appointment ID' });

    if (typeof id === 'string' && id.includes('req_')) {
        id = id.replace(/req_/g, '');
    }
    const parsedId = parseInt(id, 10);
    if (isNaN(parsedId) || parsedId <= 0) {
        return res.status(400).json({ error: 'Invalid appointment ID format' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Pessimistic row-lock on pending appointment
        const [pending] = await connection.query(
            'SELECT * FROM appointments WHERE id = ? FOR UPDATE',
            [parsedId]
        );
        if (!pending || pending.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Not found or already approved' });
        }

        const appt = pending[0];

        // 2. Insert into approved_appointments
        await connection.query(
            'INSERT INTO approved_appointments (date, slot, phone, name, address, email, city) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [appt.date, appt.slot, appt.phone, appt.name, appt.address, appt.email, appt.city]
        );

        // 3. Atomically remove from pending appointments
        await connection.query('DELETE FROM appointments WHERE id = ?', [parsedId]);

        // 4. Ensure claimed slot is locked/recorded in slots table
        await connection.query(
            'INSERT IGNORE INTO slots (date, slot) VALUES (?, ?)',
            [appt.date, appt.slot]
        );

        // 5. Release any temporary locks
        await connection.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [appt.date, appt.slot]);

        await connection.commit();

        await logSecurityEvent({
            action: 'APPOINTMENT_APPROVED',
            req,
            statusCode: 200,
            details: { appointmentId: parsedId, patientName: appt.name, date: appt.date, slot: appt.slot }
        });

        emailService.sendStatusUpdate(appt.email, appt.name, appt.date, appt.slot, 'approved', {
            id: appt.id,
            table: 'approved_appointments',
            phone: appt.phone
        }).catch(e => console.error("Email err:", e));

        res.json({ message: 'Approved successfully' });
    } catch (err) {
        await connection.rollback();
        console.error('Approve transaction error:', err);
        res.status(500).json({ error: 'Database transaction error' });
    } finally {
        connection.release();
    }
};

const deleteAppointment = async (req, res) => {
    let { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Missing appointment ID' });

    try {
        let tableName = 'appointments';
        let actualId = id;

        if (typeof id === 'string' && id.includes('req_')) {
            tableName = 'appointments';
            actualId = id.replace(/req_/g, '');
        } else if (typeof id === 'string' && id.includes('appt_')) {
            tableName = 'approved_appointments';
            actualId = id.replace(/appt_/g, '');
        }

        const parsedId = parseInt(actualId, 10);
        if (isNaN(parsedId) || parsedId <= 0) {
            return res.status(400).json({ error: 'Invalid appointment ID format' });
        }

        if (!ALLOWED_APPT_TABLES.includes(tableName)) {
            return res.status(400).json({ error: 'Invalid target table' });
        }

        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            const [existing] = await connection.query(
                `SELECT * FROM ${tableName} WHERE id = ? FOR UPDATE`,
                [actualId]
            );

            if (!existing || existing.length === 0) {
                await connection.rollback();
                return res.status(404).json({ error: 'Not found' });
            }

            const appt = existing[0];

            // 1. Delete appointment
            await connection.query(`DELETE FROM ${tableName} WHERE id = ?`, [actualId]);

            // 2. Free slot in slots table and any slot_locks
            await connection.query('DELETE FROM slots WHERE date = ? AND slot = ?', [appt.date, appt.slot]);
            await connection.query('DELETE FROM slot_locks WHERE date = ? AND slot = ?', [appt.date, appt.slot]);

            await connection.commit();

            await logSecurityEvent({
                action: 'APPOINTMENT_DELETED',
                req,
                statusCode: 200,
                details: { appointmentId: parsedId, table: tableName, patientName: appt.name }
            });

            emailService.sendStatusUpdate(appt.email, appt.name, appt.date, appt.slot, 'cancelled', {
                id: actualId,
                table: tableName,
                phone: appt.phone
            }).catch(e => console.error("Email err:", e));

            res.json({ message: 'Deleted successfully' });
        } catch (txErr) {
            await connection.rollback();
            throw txErr;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('Delete transaction error:', err);
        res.status(500).json({ error: 'Database transaction error' });
    }
};

const rescheduleAppointment = async (req, res) => {
    const { id: rawId } = req.params;
    const date = req.body.date || req.body.newDate;
    const slot = req.body.slot || req.body.newSlot;

    if (!date || !slot) {
        return res.status(400).json({ error: 'Date and slot are required for rescheduling' });
    }

    try {
        let tableName = 'approved_appointments';
        let actualId = rawId;

        if (typeof rawId === 'string' && rawId.includes('req_')) {
            tableName = 'appointments';
            actualId = rawId.replace(/req_/g, '');
        } else if (typeof rawId === 'string' && rawId.includes('appt_')) {
            tableName = 'approved_appointments';
            actualId = rawId.replace(/appt_/g, '');
        }

        const parsedId = parseInt(actualId, 10);
        if (isNaN(parsedId) || parsedId <= 0) {
            return res.status(400).json({ error: 'Invalid appointment ID format' });
        }

        if (!ALLOWED_APPT_TABLES.includes(tableName)) {
            return res.status(400).json({ error: 'Invalid target table' });
        }

        // Get old details for slot cleanup
        const [oldApptRows] = await db.query(`SELECT * FROM ${tableName} WHERE id = ?`, [parsedId]);
        if (!oldApptRows || oldApptRows.length === 0) {
            return res.status(404).json({ error: 'Appointment not found' });
        }
        const oldAppt = oldApptRows[0];

        // Update appointment with new date, slot, and status
        if (tableName === 'approved_appointments') {
            await db.query(
                `UPDATE approved_appointments SET date = ?, slot = ?, status = 'rescheduled' WHERE id = ?`,
                [date, slot, parsedId]
            );
        } else {
            await db.query(
                `UPDATE appointments SET date = ?, slot = ? WHERE id = ?`,
                [date, slot, parsedId]
            );
        }

        // Clean up old slot if no other appointment uses it
        if (oldAppt.date && oldAppt.slot) {
            const oldDateStr = typeof oldAppt.date === 'string' ? oldAppt.date.split('T')[0] : new Date(oldAppt.date).toISOString().split('T')[0];
            const [otherUses] = await db.query(
                `SELECT id FROM approved_appointments WHERE date = ? AND slot = ? AND id != ?`,
                [oldDateStr, oldAppt.slot, parsedId]
            );
            if (!otherUses || otherUses.length === 0) {
                await db.query(`DELETE FROM slots WHERE date = ? AND slot = ?`, [oldDateStr, oldAppt.slot]).catch(() => {});
            }
        }

        // Insert new slot into slots table
        await db.query(`INSERT IGNORE INTO slots (date, slot) VALUES (?, ?)`, [date, slot]).catch(() => {});

        // Release temporary locks on new slot
        await db.query(`DELETE FROM slot_locks WHERE date = ? AND slot = ?`, [date, slot]).catch(() => {});

        // Send email notification to patient if email exists
        if (oldAppt.email) {
            emailService.sendStatusUpdate(oldAppt.email, oldAppt.name, date, slot, 'rescheduled', {
                id: parsedId,
                table: tableName,
                phone: oldAppt.phone
            }).catch(e => console.error('Reschedule notification email error:', e));
        }

        await logSecurityEvent({
            action: 'APPOINTMENT_RESCHEDULED',
            req,
            statusCode: 200,
            details: { id: parsedId, table: tableName, oldDate: oldAppt.date, oldSlot: oldAppt.slot, newDate: date, newSlot: slot }
        });

        res.json({ success: true, message: 'Visit rescheduled successfully', date, slot });
    } catch (err) {
        console.error('Error rescheduling appointment:', err);
        res.status(500).json({ error: 'Database error while rescheduling' });
    }
};

const getPastVisits = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
        const offset = (page - 1) * limit;
        const q = req.query.q ? req.query.q.trim() : '';
        const status = req.query.status ? req.query.status.trim() : '';
        const phone = req.query.phone ? req.query.phone.trim() : '';

        let whereConditions = [];
        let params = [];

        if (phone) {
            const normalizedPhone = normalizePhone(phone);
            whereConditions.push('phone = ?');
            params.push(normalizedPhone);
        }

        if (q) {
            whereConditions.push('(name LIKE ? OR phone LIKE ? OR email LIKE ? OR city LIKE ? OR address LIKE ?)');
            params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
        }

        if (status) {
            whereConditions.push('status = ?');
            params.push(status);
        }

        const whereSql = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

        // Total count
        const [countResult] = await db.query(
            `SELECT COUNT(*) as total FROM approved_appointments ${whereSql}`,
            params
        );
        const total = countResult[0].total;

        // Fetch paginated visits ORDER BY date DESC, slot DESC (Latest first!)
        const [visits] = await db.query(
            `SELECT * FROM approved_appointments ${whereSql} ORDER BY date DESC, slot DESC LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        res.json({
            visits,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit) || 1,
                hasNext: page < Math.ceil(total / limit),
                hasPrev: page > 1
            }
        });
    } catch (err) {
        console.error('Error fetching past visits:', err);
        res.status(500).json({ error: 'Database error fetching past visits' });
    }
};

module.exports = {
    ALLOWED_APPT_TABLES,
    getDashboard,
    getAppointmentsApi,
    deletePastAppointments,
    getPatientHistory,
    updateAppointmentNotes,
    approveAppointment,
    deleteAppointment,
    rescheduleAppointment,
    getPastVisits
};
