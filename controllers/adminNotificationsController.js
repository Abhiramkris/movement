const db = require('../config/db');
const emailService = require('../utils/email');
const { getQueueStats, retryEmail, enqueueEmail } = require('../utils/emailQueue');

const getNotificationsPage = async (req, res) => {
    try {
        const [groups] = await db.query('SELECT g.*, COUNT(m.id) as member_count FROM email_groups g LEFT JOIN email_group_members m ON g.id = m.group_id GROUP BY g.id, g.name, g.description, g.created_at ORDER BY g.created_at DESC');
        const [log] = await db.query('SELECT * FROM email_log ORDER BY id DESC LIMIT 50');
        const queueStats = await getQueueStats(50);
        const [patients] = await db.query(`
            SELECT DISTINCT name, email, phone FROM (
                SELECT name COLLATE utf8mb4_unicode_ci as name, 
                       email COLLATE utf8mb4_unicode_ci as email, 
                       phone COLLATE utf8mb4_unicode_ci as phone 
                FROM approved_appointments WHERE email IS NOT NULL AND email != ''
                UNION
                SELECT name COLLATE utf8mb4_unicode_ci as name, 
                       email COLLATE utf8mb4_unicode_ci as email, 
                       phone COLLATE utf8mb4_unicode_ci as phone 
                FROM call_requests WHERE email IS NOT NULL AND email != ''
            ) as all_patients ORDER BY name
        `);
        res.render('admin/notifications', { groups, log, patients, queueStats });
    } catch (err) {
        console.error('Error loading notification center:', err);
        res.status(500).send('Database error');
    }
};

const sendNotification = async (req, res) => {
    const { email, name, subject, message } = req.body;
    if (!email || !subject || !message) {
        return res.status(400).json({ error: 'Email, subject, and message are required' });
    }

    try {
        await emailService.sendCustomEmail(email, name || '', subject, message);
        res.json({ success: true, message: 'Email queued for delivery successfully' });
    } catch (err) {
        console.error('Error sending notification:', err);
        res.status(500).json({ error: 'Failed to queue email' });
    }
};

const sendGroupNotification = async (req, res) => {
    const { group_id, subject, message } = req.body;
    if (!group_id || !subject || !message) {
        return res.status(400).json({ error: 'Group, subject, and message are required' });
    }

    try {
        const [members] = await db.query('SELECT * FROM email_group_members WHERE group_id = ?', [group_id]);
        const [group] = await db.query('SELECT name FROM email_groups WHERE id = ?', [group_id]);
        if (!members.length) return res.status(400).json({ error: 'Group has no members' });

        let sent = 0, failed = 0;

        for (const member of members) {
            try {
                await emailService.sendCustomEmail(member.email, member.name || '', subject, message);
                await db.query(
                    'INSERT INTO email_log (recipient_email, recipient_name, subject, message, type, group_name) VALUES (?,?,?,?,?,?)',
                    [member.email, member.name || '', subject, message, 'group', group[0]?.name || '']
                );
                sent++;
            } catch (e) {
                failed++;
                await db.query(
                    'INSERT INTO email_log (recipient_email, recipient_name, subject, message, type, group_name, status) VALUES (?,?,?,?,?,?,?)',
                    [member.email, member.name || '', subject, message, 'group', group[0]?.name || '', 'failed']
                ).catch(() => { });
            }
        }

        res.json({ success: true, message: `Sent to ${sent}/${sent + failed} members` });
    } catch (err) {
        console.error('Error sending group email:', err);
        res.status(500).json({ error: 'Failed to send group email' });
    }
};

const createGroup = async (req, res) => {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Group name is required' });

    try {
        const [result] = await db.query('INSERT INTO email_groups (name, description) VALUES (?,?)', [name, description || '']);
        res.json({ success: true, id: result.insertId, message: 'Group created' });
    } catch (err) {
        console.error('Error creating group:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const getGroupMembers = async (req, res) => {
    try {
        const [members] = await db.query('SELECT * FROM email_group_members WHERE group_id = ? ORDER BY added_at DESC', [req.params.id]);
        res.json(members);
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
};

const ensureUniqueEmails = (req, res, next) => {
    let { members } = req.body;

    if (!members && req.body.email) {
        members = [{ email: req.body.email, name: req.body.name }];
    }

    if (!members || !Array.isArray(members)) {
        return res.status(400).json({ error: 'Invalid members payload' });
    }

    const uniqueMap = new Map();
    members.forEach(m => {
        if (m.email) {
            const lowerEmail = m.email.toLowerCase().trim();
            if (!uniqueMap.has(lowerEmail)) {
                uniqueMap.set(lowerEmail, { email: lowerEmail, name: m.name || '' });
            }
        }
    });

    req.uniqueMembers = Array.from(uniqueMap.values());
    next();
};

const addGroupMembers = async (req, res) => {
    const groupId = req.params.id;
    const members = req.uniqueMembers;

    if (members.length === 0) return res.status(400).json({ error: 'No valid emails provided' });

    try {
        const [existingRows] = await db.query('SELECT email FROM email_group_members WHERE group_id = ?', [groupId]);
        const existingEmails = new Set(existingRows.map(r => r.email.toLowerCase()));

        const toInsert = members.filter(m => !existingEmails.has(m.email));

        if (toInsert.length === 0) {
            return res.json({ success: true, message: 'All provided members are already in the group' });
        }

        const values = toInsert.map(m => [groupId, m.email, m.name]);
        const placeholders = toInsert.map(() => '(?, ?, ?)').join(', ');
        const flatValues = values.reduce((acc, val) => acc.concat(val), []);

        await db.query(`INSERT INTO email_group_members (group_id, email, name) VALUES ${placeholders}`, flatValues);

        res.json({ success: true, message: `Added ${toInsert.length} member(s)` });
    } catch (err) {
        console.error('Error adding group members:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const removeGroupMember = async (req, res) => {
    const { member_id } = req.body;
    try {
        await db.query('DELETE FROM email_group_members WHERE id = ? AND group_id = ?', [member_id, req.params.id]);
        res.json({ success: true, message: 'Member removed' });
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
};

const deleteGroup = async (req, res) => {
    try {
        await db.query('DELETE FROM email_groups WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Group deleted' });
    } catch (err) {
        console.error('Error deleting group:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const getEmailQueueApi = async (req, res) => {
    try {
        const stats = await getQueueStats(50);
        res.json(stats);
    } catch (err) {
        console.error('Error fetching email queue stats:', err);
        res.status(500).json({ error: 'Failed to fetch queue statistics' });
    }
};

const retryEmailApi = async (req, res) => {
    const queueId = parseInt(req.params.id, 10);
    if (!queueId || isNaN(queueId)) {
        return res.status(400).json({ error: 'Valid email queue ID required' });
    }

    try {
        const result = await retryEmail(queueId);
        res.json(result);
    } catch (err) {
        console.error('Error retrying email:', err);
        res.status(500).json({ error: err.message || 'Failed to retry email' });
    }
};

const sendTestEmailApi = async (req, res) => {
    const targetEmail = req.body.email ? String(req.body.email).trim() : 'kabhiram67@gmail.com';
    try {
        const result = await emailService.sendBookingConfirmation(
            targetEmail,
            'Test Patient',
            new Date().toISOString().split('T')[0],
            '10:00 AM'
        );
        res.json({
            success: true,
            message: `Test email successfully queued for ${targetEmail}. Check email logs & queue status in a few seconds.`,
            result
        });
    } catch (err) {
        console.error('Error sending test email:', err);
        res.status(500).json({ error: err.message || 'Failed to dispatch test email' });
    }
};

module.exports = {
    getNotificationsPage,
    sendNotification,
    sendGroupNotification,
    createGroup,
    getGroupMembers,
    ensureUniqueEmails,
    addGroupMembers,
    removeGroupMember,
    deleteGroup,
    getEmailQueueApi,
    retryEmailApi,
    sendTestEmailApi
};
