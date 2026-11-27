const db = require('../config/db');

const getAuditLogs = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
        const [logs] = await db.query(
            'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?',
            [limit]
        );
        res.json(logs);
    } catch (err) {
        console.error('Error fetching audit logs:', err);
        res.status(500).json({ error: 'Failed to retrieve audit logs' });
    }
};

const updateSettings = async (req, res) => {
    try {
        const { key, value } = req.body;
        if (!key || value === undefined) return res.status(400).json({ error: 'Key and value required' });

        await db.query(
            'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
            [key, value, value]
        );
        res.json({ success: true, message: 'Settings saved' });
    } catch (err) {
        console.error('Error saving settings:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

module.exports = {
    getAuditLogs,
    updateSettings
};
