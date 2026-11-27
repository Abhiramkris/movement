const db = require('../config/db');
const { Resend } = require('resend');
const dotenv = require('dotenv');
dotenv.config();

// Primary Resend Client
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM_EMAIL = 'Movement Science <noreply@movement-science.com>';

let queueInterval = null;
let isProcessing = false;

/**
 * Enqueue an email into the database queue and create initial audit log
 */
async function enqueueEmail({
    to,
    name = '',
    subject,
    html,
    text = '',
    type = 'general',
    groupName = null,
    metadata = {}
}) {
    if (!to || !subject || !html) {
        throw new Error('Email recipient, subject, and content are required');
    }

    const cleanTo = String(to).trim();
    const cleanName = String(name || '').trim();
    const cleanSubject = String(subject).trim();

    try {
        // 1. Insert into email_queue
        const [queueResult] = await db.query(
            `INSERT INTO email_queue 
             (recipient_email, recipient_name, subject, html_body, text_body, email_type, status, attempts, max_attempts, next_retry_at)
             VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, 3, NOW())`,
            [cleanTo, cleanName, cleanSubject, html, text, type]
        );
        const queueId = queueResult.insertId;

        // 2. Insert into email_log with 'queued' status
        const [logResult] = await db.query(
            `INSERT INTO email_log 
             (recipient_email, recipient_name, subject, message, type, group_name, status, queue_id)
             VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
            [cleanTo, cleanName, cleanSubject, text || cleanSubject, type, groupName, queueId]
        );
        const logId = logResult.insertId;

        // 3. Trigger immediate processing in next tick
        setImmediate(() => {
            processQueue().catch(err => console.error('[EmailQueue] Immediate process error:', err.message));
        });

        return { queueId, logId };
    } catch (err) {
        console.error('[EmailQueue] Failed to enqueue email:', err);
        throw err;
    }
}

/**
 * Process pending items in the email queue
 */
async function processQueue() {
    if (isProcessing) return;
    isProcessing = true;

    try {
        // Fetch up to 10 pending emails that are due for delivery
        const [pendingEmails] = await db.query(
            `SELECT * FROM email_queue 
             WHERE status = 'pending' AND next_retry_at <= NOW() AND attempts < max_attempts 
             ORDER BY id ASC LIMIT 10`
        );

        if (!pendingEmails || pendingEmails.length === 0) {
            isProcessing = false;
            return;
        }

        for (const item of pendingEmails) {
            // Lock item to 'processing' to prevent concurrent workers from double-sending
            await db.query(
                `UPDATE email_queue SET status = 'processing', updated_at = NOW() WHERE id = ? AND status = 'pending'`,
                [item.id]
            );

            let sendSuccess = false;
            let providerId = null;
            let providerName = 'none';
            let errorMessage = null;

            // --- Attempt 1: Resend ---
            if (resend) {
                try {
                    const sendPayload = {
                        from: FROM_EMAIL,
                        to: item.recipient_email,
                        subject: item.subject,
                        html: item.html_body
                    };
                    if (item.text_body) sendPayload.text = item.text_body;

                    const res = await resend.emails.send(sendPayload);

                    if (res.error) {
                        errorMessage = res.error.message || JSON.stringify(res.error);
                        console.warn(`[EmailQueue] Resend reported error for #${item.id} (${item.recipient_email}):`, errorMessage);
                    } else if (res.data && res.data.id) {
                        sendSuccess = true;
                        providerName = 'resend';
                        providerId = res.data.id;
                        console.log(`[EmailQueue] Successfully sent #${item.id} to ${item.recipient_email} via Resend (ID: ${providerId})`);
                    } else {
                        errorMessage = 'Unknown response from Resend API';
                    }
                } catch (resendErr) {
                    errorMessage = resendErr.message || 'Resend network error';
                    console.error(`[EmailQueue] Resend exception for #${item.id}:`, errorMessage);
                }
            } else {
                errorMessage = 'No active email provider configured (RESEND_API_KEY missing)';
            }

            // --- Update Status in DB ---
            const nextAttempt = item.attempts + 1;

            if (sendSuccess) {
                // Mark queue item as sent
                await db.query(
                    `UPDATE email_queue 
                     SET status = 'sent', provider_used = ?, provider_message_id = ?, last_error = NULL, updated_at = NOW() 
                     WHERE id = ?`,
                    [providerName, providerId, item.id]
                );

                // Update email_log
                await db.query(
                    `UPDATE email_log 
                     SET status = 'sent', provider_used = ?, provider_message_id = ?, error_message = NULL, sent_at = NOW() 
                     WHERE queue_id = ?`,
                    [providerName, providerId, item.id]
                );
            } else {
                const isFinalFailure = nextAttempt >= item.max_attempts;
                const nextStatus = isFinalFailure ? 'failed' : 'pending';
                // Exponential backoff: attempt 1 -> 15s, attempt 2 -> 45s, attempt 3 -> 90s
                const backoffSeconds = nextAttempt * 15;

                await db.query(
                    `UPDATE email_queue 
                     SET status = ?, attempts = ?, last_error = ?, 
                         next_retry_at = DATE_ADD(NOW(), INTERVAL ? SECOND), updated_at = NOW() 
                     WHERE id = ?`,
                    [nextStatus, nextAttempt, errorMessage, backoffSeconds, item.id]
                );

                await db.query(
                    `UPDATE email_log 
                     SET status = ?, error_message = ?, sent_at = NOW() 
                     WHERE queue_id = ?`,
                    [nextStatus, errorMessage, item.id]
                );

                console.warn(`[EmailQueue] #${item.id} delivery failed (attempt ${nextAttempt}/${item.max_attempts}). Status: ${nextStatus}. Reason: ${errorMessage}`);
            }
        }
    } catch (err) {
        console.error('[EmailQueue] Error processing queue:', err);
    } finally {
        isProcessing = false;
    }
}

/**
 * Start recurring background queue sweeper
 */
function startQueueWorker(intervalMs = 20000) {
    if (queueInterval) return;
    queueInterval = setInterval(() => {
        processQueue().catch(() => {});
    }, intervalMs);
    console.log(`✅ Email Queue background worker started (checking every ${intervalMs / 1000}s)`);
}

function stopQueueWorker() {
    if (queueInterval) {
        clearInterval(queueInterval);
        queueInterval = null;
    }
}

/**
 * Manually retry a failed email from the queue
 */
async function retryEmail(queueId) {
    const [rows] = await db.query('SELECT * FROM email_queue WHERE id = ?', [queueId]);
    if (!rows || rows.length === 0) {
        throw new Error('Email queue item not found');
    }

    await db.query(
        `UPDATE email_queue 
         SET status = 'pending', attempts = 0, next_retry_at = NOW(), last_error = NULL 
         WHERE id = ?`,
        [queueId]
    );

    await db.query(
        `UPDATE email_log 
         SET status = 'queued', error_message = NULL 
         WHERE queue_id = ?`,
        [queueId]
    );

    setImmediate(() => {
        processQueue().catch(() => {});
    });

    return { success: true, message: `Email #${queueId} requeued for immediate delivery.` };
}

/**
 * Get comprehensive email queue summary & items for Admin UI
 */
async function getQueueStats(limit = 25) {
    const [counts] = await db.query(`
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing,
            SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
        FROM email_queue
    `);

    const [items] = await db.query(`
        SELECT id, recipient_email, recipient_name, subject, email_type, status, attempts, max_attempts, next_retry_at, last_error, provider_used, provider_message_id, created_at, updated_at
        FROM email_queue
        ORDER BY id DESC
        LIMIT ?
    `, [limit]);

    return {
        summary: {
            total: counts[0].total || 0,
            pending: counts[0].pending || 0,
            processing: counts[0].processing || 0,
            sent: counts[0].sent || 0,
            failed: counts[0].failed || 0
        },
        items
    };
}

module.exports = {
    enqueueEmail,
    processQueue,
    startQueueWorker,
    stopQueueWorker,
    retryEmail,
    getQueueStats
};
