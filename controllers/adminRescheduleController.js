const db = require('../config/db');
const { logSecurityEvent } = require('../middleware/auditLogger');
const emailService = require('../utils/email');

const ALLOWED_APPT_TABLES = Object.freeze(['appointments', 'approved_appointments']);

const getRescheduleRequests = async (req, res) => {
    try {
        const [requests] = await db.query(
            "SELECT * FROM reschedule_requests WHERE status = 'pending' ORDER BY created_at DESC"
        );
        res.json(requests);
    } catch (err) {
        console.error('Error fetching reschedule requests:', err);
        res.status(500).json({ error: 'Database error', details: err.message });
    }
};

const approveRescheduleRequest = async (req, res) => {
    const reqId = parseInt(req.params.id, 10);
    if (isNaN(reqId) || reqId <= 0) return res.status(400).json({ error: 'Invalid ID format' });

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Lock reschedule request
        const [requestRows] = await connection.query(
            'SELECT * FROM reschedule_requests WHERE id = ? FOR UPDATE',
            [reqId]
        );
        if (requestRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Request not found' });
        }

        const request = requestRows[0];
        const { appointment_id, appointment_table, requested_date, requested_slot } = request;

        if (!ALLOWED_APPT_TABLES.includes(appointment_table)) {
            await connection.rollback();
            return res.status(400).json({ error: 'Invalid target table reference' });
        }
        const apptId = parseInt(appointment_id, 10);
        if (isNaN(apptId) || apptId <= 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Invalid appointment ID reference' });
        }

        // 2. Check if requested slot is already taken with FOR UPDATE
        const [slotTaken] = await connection.query(
            'SELECT * FROM slots WHERE date = ? AND slot = ? FOR UPDATE',
            [requested_date, requested_slot]
        );

        if (slotTaken.length > 0) {
            await connection.rollback();
            return res.status(409).json({ error: 'Conflict: The requested slot is already booked.' });
        }

        // 3. Fetch current appointment details to free previous slot
        const [curAppt] = await connection.query(
            `SELECT * FROM ${appointment_table} WHERE id = ? FOR UPDATE`,
            [apptId]
        );

        if (curAppt.length > 0) {
            await connection.query(
                'DELETE FROM slots WHERE date = ? AND slot = ?',
                [curAppt[0].date, curAppt[0].slot]
            );
        }

        // 4. Update appointment with new date and slot
        await connection.query(
            `UPDATE ${appointment_table} SET date = ?, slot = ? WHERE id = ?`,
            [requested_date, requested_slot, apptId]
        );

        // 5. Claim new slot in slots table and remove any slot_locks
        await connection.query(
            'INSERT INTO slots (date, slot) VALUES (?, ?)',
            [requested_date, requested_slot]
        );
        await connection.query(
            'DELETE FROM slot_locks WHERE date = ? AND slot = ?',
            [requested_date, requested_slot]
        );

        // 6. Mark request as approved
        await connection.query('UPDATE reschedule_requests SET status = "approved" WHERE id = ?', [reqId]);

        await connection.commit();

        await logSecurityEvent({
            action: 'RESCHEDULE_APPROVED',
            req,
            statusCode: 200,
            details: { requestId: reqId, appointmentId: apptId, table: appointment_table, requestedDate: requested_date, requestedSlot: requested_slot }
        });

        // Send confirmation email asynchronously
        const [apptRows] = await db.query(
            `SELECT name, email, phone FROM ${appointment_table} WHERE id = ?`,
            [apptId]
        );
        if (apptRows.length > 0) {
            const appt = apptRows[0];
            emailService.sendStatusUpdate(appt.email, appt.name, requested_date, requested_slot, 'rescheduled', {
                id: apptId,
                table: appointment_table,
                phone: appt.phone
            }).catch(e => console.error('Error sending reschedule approval email:', e));
        }

        res.json({ success: true, message: 'Reschedule approved and appointment updated' });
    } catch (err) {
        await connection.rollback();
        console.error('Error approving reschedule transaction:', err);
        res.status(500).json({ error: 'Database transaction error' });
    } finally {
        connection.release();
    }
};

const rejectRescheduleRequest = async (req, res) => {
    const reqId = parseInt(req.params.id, 10);
    if (isNaN(reqId) || reqId <= 0) return res.status(400).json({ error: 'Invalid ID format' });

    try {
        const [requestRows] = await db.query('SELECT * FROM reschedule_requests WHERE id = ?', [reqId]);
        if (requestRows.length === 0) return res.status(404).json({ error: 'Request not found' });

        const request = requestRows[0];

        await db.query('UPDATE reschedule_requests SET status = "rejected" WHERE id = ?', [reqId]);

        await logSecurityEvent({
            action: 'RESCHEDULE_REJECTED',
            req,
            statusCode: 200,
            details: { requestId: reqId }
        });

        emailService.sendCustomEmail(
            request.patient_phone,
            request.patient_name,
            'Reschedule Request Update',
            `Your request to reschedule your appointment to ${request.requested_date} at ${request.requested_slot} could not be accommodated at this time. Please contact us to find another suitable slot.`
        ).catch(e => console.error('Error sending reject notification:', e));

        res.json({ success: true, message: 'Reschedule request rejected' });
    } catch (err) {
        console.error('Error rejecting reschedule:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

module.exports = {
    ALLOWED_APPT_TABLES,
    getRescheduleRequests,
    approveRescheduleRequest,
    rejectRescheduleRequest
};
