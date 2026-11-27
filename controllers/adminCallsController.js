const db = require('../config/db');
const { logSecurityEvent } = require('../middleware/auditLogger');
const emailService = require('../utils/email');

const getCallsPage = async (req, res) => {
    try {
        const [results] = await db.query('SELECT * FROM call_requests ORDER BY created_at DESC, id DESC');
        res.render('admin/caller', { callRequests: results });
    } catch (err) {
        res.status(500).send('Database error');
    }
};

const updateCallStatus = async (req, res) => {
    const callId = parseInt(req.params.id, 10);
    if (isNaN(callId) || callId <= 0) return res.status(400).json({ error: 'Invalid ID format' });

    const { status } = req.body;
    const validStatuses = ['new', 'contacted', 'follow_up', 'resolved'];

    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    try {
        const [result] = await db.query('UPDATE call_requests SET status = ? WHERE id = ?', [status, callId]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Request not found' });

        await logSecurityEvent({
            action: 'CALL_STATUS_UPDATED',
            req,
            statusCode: 200,
            details: { requestId: callId, newStatus: status }
        });

        res.json({ success: true, message: `Status updated to ${status}` });
    } catch (err) {
        console.error('Error updating call request status:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const replyCall = async (req, res) => {
    const callId = parseInt(req.params.id, 10);
    if (isNaN(callId) || callId <= 0) return res.status(400).json({ error: 'Invalid ID format' });

    const { message } = req.body;

    if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Reply message is required' });
    }

    try {
        const [rows] = await db.query('SELECT * FROM call_requests WHERE id = ?', [callId]);
        if (rows.length === 0) return res.status(404).json({ error: 'Request not found' });

        const request = rows[0];
        if (!request.email) return res.status(400).json({ error: 'No email address for this request' });

        await emailService.sendCallRequestReply(request.email, request.name || 'Valued Patient', message.trim());

        await db.query("UPDATE call_requests SET status = 'contacted' WHERE id = ? AND status = 'new'", [callId]);

        await logSecurityEvent({
            action: 'CALL_REPLY_SENT',
            req,
            statusCode: 200,
            details: { requestId: callId, recipientEmail: request.email }
        });

        res.json({ success: true, message: 'Reply sent successfully' });
    } catch (err) {
        console.error('Error sending call request reply:', err);
        res.status(500).json({ error: 'Failed to send reply' });
    }
};

const deleteCall = async (req, res) => {
    const callId = parseInt(req.params.id, 10);
    if (isNaN(callId) || callId <= 0) return res.status(400).json({ error: 'Invalid ID format' });

    try {
        await db.query('DELETE FROM call_requests WHERE id = ?', [callId]);

        await logSecurityEvent({
            action: 'CALL_REQUEST_DELETED',
            req,
            statusCode: 200,
            details: { requestId: callId }
        });

        res.json({ success: true, message: 'Deleted successfully' });
    } catch (err) {
        console.error('Error deleting call request:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

module.exports = {
    getCallsPage,
    updateCallStatus,
    replyCall,
    deleteCall
};
