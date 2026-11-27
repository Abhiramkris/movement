const db = require('../config/db');
const { normalizePhone } = require('../utils/helpers');

async function getSetting(key, defaultValue = null) {
    try {
        const [rows] = await db.query('SELECT setting_value FROM app_settings WHERE setting_key = ?', [key]);
        return rows.length ? rows[0].setting_value : defaultValue;
    } catch (e) {
        return defaultValue;
    }
}

const getPatientsPage = async (req, res) => {
    try {
        const groupingPref = await getSetting('patient_grouping');
        const needsGroupingPreference = !groupingPref;

        let groupBy = 'phone, name, email, city';
        let whereClause = "phone IS NOT NULL AND phone != ''";

        if (groupingPref === 'email') {
            groupBy = 'email, name, phone, city';
            whereClause = "email IS NOT NULL AND email != ''";
        } else if (groupingPref === 'both') {
            groupBy = 'phone, email, name, city';
            whereClause = "(phone IS NOT NULL AND phone != '') OR (email IS NOT NULL AND email != '')";
        }

        const [patients] = await db.query(`
            SELECT name, phone, email, city,
                   COUNT(*) as total_visits,
                   MAX(date) as last_visit,
                   MIN(date) as first_visit
            FROM approved_appointments
            WHERE ${whereClause}
            GROUP BY ${groupBy}
            ORDER BY last_visit DESC
        `);
        res.render('admin/patients', { patients, needsGroupingPreference, currentGrouping: groupingPref });
    } catch (err) {
        console.error('Error fetching patients:', err);
        res.status(500).send('Database error');
    }
};

const searchPatients = async (req, res) => {
    const q = req.query.q || '';
    if (!q.trim()) return res.json([]);

    try {
        const searchTerm = `%${q.trim()}%`;
        const groupingPref = await getSetting('patient_grouping') || 'phone';

        let groupBy = 'phone, name, email, city';
        let whereClause = "phone IS NOT NULL AND phone != ''";
        let callWhereClause = "phone NOT IN (SELECT DISTINCT phone FROM approved_appointments WHERE phone IS NOT NULL)";
        let callGroupBy = 'phone, name, email';

        if (groupingPref === 'email') {
            groupBy = 'email, name, phone, city';
            whereClause = "email IS NOT NULL AND email != ''";
            callWhereClause = "email NOT IN (SELECT DISTINCT email FROM approved_appointments WHERE email IS NOT NULL)";
            callGroupBy = 'email, name, phone';
        } else if (groupingPref === 'both') {
            groupBy = 'phone, email, name, city';
            whereClause = "(phone IS NOT NULL AND phone != '') OR (email IS NOT NULL AND email != '')";
            callWhereClause = "phone NOT IN (SELECT DISTINCT phone FROM approved_appointments WHERE phone IS NOT NULL) AND email NOT IN (SELECT DISTINCT email FROM approved_appointments WHERE email IS NOT NULL)";
            callGroupBy = 'phone, email, name';
        }

        const [patients] = await db.query(`
            SELECT name, phone, email, city,
                   COUNT(*) as total_visits,
                   MAX(date) as last_visit
            FROM approved_appointments
            WHERE (name LIKE ? OR phone LIKE ? OR email LIKE ?)
              AND (${whereClause})
            GROUP BY ${groupBy}
            ORDER BY last_visit DESC
            LIMIT 50
        `, [searchTerm, searchTerm, searchTerm]);

        const [callPatients] = await db.query(`
            SELECT name, phone, email, 'call_request' as source
            FROM call_requests
            WHERE (name LIKE ? OR phone LIKE ? OR email LIKE ?)
              AND (${callWhereClause})
            GROUP BY ${callGroupBy}
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm]);

        const combined = [...patients, ...callPatients.map(cp => ({
            ...cp, total_visits: 0, last_visit: null, city: ''
        }))];

        res.json(combined);
    } catch (err) {
        console.error('Error searching patients:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const getPatientDetail = async (req, res) => {
    const identifier = req.params.identifier;
    try {
        const groupingPref = await getSetting('patient_grouping') || 'phone';
        let matchField = 'phone';
        let normalizedId = identifier;

        if (groupingPref === 'phone') {
            normalizedId = normalizePhone(identifier);
        } else if (groupingPref === 'email' && identifier.includes('@')) {
            matchField = 'email';
        } else if (groupingPref === 'both') {
            if (identifier.includes('@')) {
                matchField = 'email';
            } else {
                normalizedId = normalizePhone(identifier);
            }
        } else {
            normalizedId = normalizePhone(identifier);
        }

        const [appointments] = await db.query(
            `SELECT * FROM approved_appointments WHERE ${matchField} = ? ORDER BY date DESC`,
            [normalizedId]
        );

        const [pending] = await db.query(
            `SELECT *, 'pending' as appt_status FROM appointments WHERE ${matchField} = ? ORDER BY date DESC`,
            [normalizedId]
        );

        const [calls] = await db.query(
            `SELECT * FROM call_requests WHERE ${matchField} = ? ORDER BY created_at DESC`,
            [normalizedId]
        );

        res.json({ appointments, pending, calls });
    } catch (err) {
        console.error('Error fetching patient detail:', err);
        res.status(500).json({ error: 'Database error' });
    }
};

const updatePatientDetails = async (req, res) => {
    const rawIdentifier = req.params.identifier;
    const { name, phone, email, address, city } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Patient name is required' });
    }

    try {
        const groupingPref = await getSetting('patient_grouping') || 'phone';
        let matchField = 'phone';
        let oldNormalizedId = rawIdentifier;

        if (groupingPref === 'email' && rawIdentifier.includes('@')) {
            matchField = 'email';
        } else if (groupingPref === 'both' && rawIdentifier.includes('@')) {
            matchField = 'email';
        } else {
            oldNormalizedId = normalizePhone(rawIdentifier);
        }

        const newPhone = phone ? normalizePhone(phone) : null;
        const newEmail = email ? email.trim() : null;
        const newName = name.trim();
        const newAddress = address !== undefined ? address.trim() : null;
        const newCity = city !== undefined ? city.trim() : null;

        // Update approved_appointments
        let approvedUpdates = ['name = ?'];
        let approvedParams = [newName];
        if (newPhone) { approvedUpdates.push('phone = ?'); approvedParams.push(newPhone); }
        if (newEmail) { approvedUpdates.push('email = ?'); approvedParams.push(newEmail); }
        if (newAddress !== null) { approvedUpdates.push('address = ?'); approvedParams.push(newAddress); }
        if (newCity !== null) { approvedUpdates.push('city = ?'); approvedParams.push(newCity); }
        approvedParams.push(oldNormalizedId);

        await db.query(
            `UPDATE approved_appointments SET ${approvedUpdates.join(', ')} WHERE ${matchField} = ?`,
            approvedParams
        );

        // Update pending appointments
        let pendingUpdates = ['name = ?'];
        let pendingParams = [newName];
        if (newPhone) { pendingUpdates.push('phone = ?'); pendingParams.push(newPhone); }
        if (newEmail) { pendingUpdates.push('email = ?'); pendingParams.push(newEmail); }
        if (newAddress !== null) { pendingUpdates.push('address = ?'); pendingParams.push(newAddress); }
        if (newCity !== null) { pendingUpdates.push('city = ?'); pendingParams.push(newCity); }
        pendingParams.push(oldNormalizedId);

        await db.query(
            `UPDATE appointments SET ${pendingUpdates.join(', ')} WHERE ${matchField} = ?`,
            pendingParams
        );

        // Update customers table if present
        await db.query(
            `UPDATE customers SET ${approvedUpdates.join(', ')} WHERE ${matchField} = ?`,
            approvedParams
        ).catch(() => {});

        res.json({
            success: true,
            message: 'Patient details updated successfully',
            patient: {
                name: newName,
                phone: newPhone || oldNormalizedId,
                email: newEmail,
                address: newAddress,
                city: newCity
            }
        });
    } catch (err) {
        console.error('Error updating patient details:', err);
        res.status(500).json({ error: 'Database error updating patient details' });
    }
};

module.exports = {
    getSetting,
    getPatientsPage,
    searchPatients,
    getPatientDetail,
    updatePatientDetails
};
