const { enqueueEmail, retryEmail, getQueueStats } = require('./emailQueue');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
dotenv.config();

const CONTACT_PHONE = process.env.CONTACT_PHONE || '+44 07930167674';
const CONTACT_EMAIL = 'info@movement-science.com';
const WEBSITE_URL = process.env.URL_ORIGIN || 'https://movement-science.com';
const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || 'movement-science-reschedule-secret';

/**
 * Base professional HTML email template
 */
const generateEmailHTML = (title, content, actionButton = null) => {
    const buttonHtml = actionButton ? `
        <div style="text-align: center; margin: 30px 0;">
            <a href="${actionButton.url}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                ${actionButton.text}
            </a>
        </div>
    ` : '';

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
    </head>
    <body style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f6f9; padding: 20px 0;">
            <tr>
                <td align="center">
                    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); max-width: 600px; margin: 0 auto; overflow: hidden;">
                        
                        <!-- Header -->
                        <tr>
                            <td style="background-color: #011d3b; padding: 30px; text-align: center;">
                                <h1 style="color: #ffffff; margin: 0; font-size: 24px; letter-spacing: 1px;">MOVEMENT SCIENCE</h1>
                                <p style="color: #93c5fd; margin: 6px 0 0; font-size: 13px;">Physiotherapy at Home • HCPC & MCSP Certified</p>
                            </td>
                        </tr>

                        <!-- Body -->
                        <tr>
                            <td style="padding: 40px 30px; color: #374151; font-size: 16px; line-height: 1.6;">
                                <h2 style="color: #111827; margin-top: 0; margin-bottom: 20px; font-size: 20px;">${title}</h2>
                                ${content}
                                ${buttonHtml}
                            </td>
                        </tr>

                        <!-- Contact Details -->
                        <tr>
                            <td style="background-color: #011d3b; padding: 24px 30px; text-align: center;">
                                <p style="margin: 0 0 8px 0; color: #93c5fd; font-size: 13px; font-weight: bold; letter-spacing: 1px;">CONTACT US</p>
                                <p style="margin: 0 0 6px 0; color: #e2e8f0; font-size: 14px;"><strong style="color: #93c5fd;">Phone:</strong> <a href="tel:${CONTACT_PHONE.replace(/\s/g, '')}" style="color: #e2e8f0; text-decoration: none;">${CONTACT_PHONE}</a></p>
                                <p style="margin: 0 0 6px 0; color: #e2e8f0; font-size: 14px;"><strong style="color: #93c5fd;">Email:</strong> <a href="mailto:${CONTACT_EMAIL}" style="color: #93c5fd; text-decoration: none;">${CONTACT_EMAIL}</a></p>
                                <p style="margin: 0 0 6px 0; color: #e2e8f0; font-size: 14px;"><strong style="color: #93c5fd;">Website:</strong> <a href="${WEBSITE_URL}" style="color: #93c5fd; text-decoration: none;">movement-science.com</a></p>
                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f8fafc; padding: 16px 30px; text-align: center; border-top: 1px solid #e2e8f0;">
                                <p style="margin: 0; color: #64748b; font-size: 13px;">
                                    &copy; ${new Date().getFullYear()} Movement Science. All rights reserved.
                                </p>
                                <p style="margin: 6px 0 0 0; color: #94a3b8; font-size: 11px;">
                                    Private Home Physiotherapy Visits across Maidenhead, Windsor, Reading & Berkshire.
                                </p>
                            </td>
                        </tr>

                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    `;
};

/**
 * Send Booking Confirmation to Patient via Queue
 */
const sendBookingConfirmation = async (patientEmail, patientName, date, slot) => {
    if (!patientEmail) {
        console.warn('[Email] Skipping booking confirmation: No patient email provided');
        return;
    }

    const cleanDate = date instanceof Date ? date.toISOString().split('T')[0] : (typeof date === 'string' ? date.split('T')[0] : String(date));
    const title = 'Appointment Request Received';
    const content = `
        <p>Dear ${patientName || 'Patient'},</p>
        <p>Thank you for choosing Movement Science. We have successfully received your physiotherapy appointment request.</p>
        
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <p style="margin: 0 0 10px 0;"><strong>Requested Details:</strong></p>
            <p style="margin: 0; color: #166534;">
                <span style="font-weight: bold;">Date:</span> ${cleanDate}<br>
                <span style="font-weight: bold;">Time Slot:</span> ${slot}
            </p>
        </div>
        
        <p>Our lead physiotherapist (HCPC & MCSP certified) will review your request. You will receive an official confirmation notice once your home visit is confirmed.</p>
        <p>If you have any urgent mobility needs or questions in the meantime, feel free to call us at <strong>${CONTACT_PHONE}</strong>.</p>
        <p>Warm regards,<br>The Movement Science Team</p>
    `;

    const html = generateEmailHTML(title, content);
    return await enqueueEmail({
        to: patientEmail,
        name: patientName,
        subject: `${title} - Movement Science`,
        html,
        text: `Dear ${patientName}, your appointment request for ${cleanDate} at ${slot} has been received.`,
        type: 'booking_confirmation'
    });
};

/**
 * Send New Booking Alert to Admin via Queue
 */
const sendAdminBookingAlert = async (appointmentData) => {
    const adminEmail = process.env.ADMIN_ALERT_EMAIL || 'info@movement-science.com';
    const cleanDate = appointmentData.date instanceof Date 
        ? appointmentData.date.toISOString().split('T')[0] 
        : (typeof appointmentData.date === 'string' ? appointmentData.date.split('T')[0] : String(appointmentData.date));

    const title = 'New Patient Booking Alert';
    const content = `
        <p>A new appointment request has been submitted on the website.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; width: 120px;">Patient:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${appointmentData.name}</td>
            </tr>
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Phone:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${appointmentData.phone}</td>
            </tr>
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Email:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${appointmentData.email || 'N/A'}</td>
            </tr>
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Date & Slot:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; color: #2563eb; font-weight: bold;">${cleanDate} @ ${appointmentData.slot}</td>
            </tr>
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Location:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${appointmentData.address || ''}, ${appointmentData.city || 'Maidenhead'}</td>
            </tr>
        </table>
        
        <p style="margin-top: 20px;">Please log in to the admin dashboard to approve or review this visit.</p>
    `;

    const html = generateEmailHTML(title, content, { text: 'Open Admin Dashboard', url: `${WEBSITE_URL}/admin/login` });
    return await enqueueEmail({
        to: adminEmail,
        name: 'Movement Science Admin',
        subject: `New Booking Request: ${appointmentData.name} (${cleanDate})`,
        html,
        text: `New booking request from ${appointmentData.name} on ${cleanDate} at ${appointmentData.slot}. Phone: ${appointmentData.phone}`,
        type: 'admin_alert'
    });
};

/**
 * Send Status Update to Patient (Approved/Cancelled/Rescheduled) via Queue
 */
const sendStatusUpdate = async (patientEmail, patientName, date, slot, status, appointmentMeta = null) => {
    if (!patientEmail) {
        console.warn('[Email] Skipping status update: No recipient email provided');
        return;
    }

    const isApproved = status === 'approved';
    const isRescheduled = status === 'rescheduled';
    const title = isApproved ? 'Appointment Confirmed!' : (isRescheduled ? 'Appointment Rescheduled' : 'Appointment Cancelled');
    const statusColor = isApproved ? '#16a34a' : (isRescheduled ? '#2563eb' : '#dc2626');
    const dateStr = date instanceof Date ? date.toISOString().split('T')[0] : (typeof date === 'string' ? date.split('T')[0] : String(date));

    // Generate reschedule token for approved/rescheduled emails
    let rescheduleButton = null;
    if ((isApproved || isRescheduled) && appointmentMeta) {
        try {
            const token = jwt.sign({
                appointmentId: appointmentMeta.id,
                table: appointmentMeta.table || 'approved_appointments',
                phone: appointmentMeta.phone
            }, JWT_SECRET, { expiresIn: '7d' });
            const rescheduleUrl = `${WEBSITE_URL}/reschedule?token=${token}`;
            rescheduleButton = { text: 'Request Reschedule', url: rescheduleUrl };
        } catch (e) {
            console.error('Failed to generate reschedule token:', e);
        }
    }

    let content = `<p>Dear ${patientName || 'Patient'},</p>`;

    if (isApproved) {
        content += `
            <p>Great news! Your home physiotherapy visit has been officially confirmed.</p>
            <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 15px; margin: 20px 0;">
                <p style="margin: 0; font-size: 18px;"><strong>${dateStr}</strong> at <strong>${slot}</strong></p>
            </div>
            <p>Our physiotherapist will arrive at your home at the scheduled time. If you need to make any changes, please let us know at least 24 hours in advance.</p>
        `;
    } else if (isRescheduled) {
        content += `
            <p>Your physiotherapy visit has been rescheduled to a new time slot:</p>
            <div style="background-color: #eff6ff; border-left: 4px solid #2563eb; padding: 15px; margin: 20px 0;">
                <p style="margin: 0; font-size: 18px;"><strong>${dateStr}</strong> at <strong>${slot}</strong></p>
            </div>
            <p>If this new time does not work for you, you can request a reschedule using the button below or by calling us.</p>
        `;
    } else {
        content += `
            <p>We regret to inform you that we are unable to fulfill your appointment request for:</p>
            <p style="color: ${statusColor}; font-weight: bold;">${dateStr} at ${slot}</p>
            <p>Please contact us directly at <strong>${CONTACT_PHONE}</strong> or reply to this email, and we will gladly find an alternative time for your home visit.</p>
        `;
    }

    const html = generateEmailHTML(title, content, rescheduleButton);
    return await enqueueEmail({
        to: patientEmail,
        name: patientName,
        subject: `${title} - Movement Science`,
        html,
        text: `Your appointment status: ${title} (${dateStr} at ${slot})`,
        type: 'status_update'
    });
};

/**
 * Send Reply to Call Request Enquiry via Queue
 */
const sendCallRequestReply = async (patientEmail, patientName, replyMessage) => {
    if (!patientEmail) throw new Error('Patient email is required to send call enquiry reply');

    const title = 'Response to Your Consultation Request';
    const content = `
        <p>Dear ${patientName || 'Patient'},</p>
        <p>Thank you for reaching out to Movement Science. We have reviewed your consultation request and our specialist would like to share the following with you:</p>
        
        <div style="background-color: #eff6ff; border-left: 4px solid #2563eb; padding: 15px; margin: 20px 0; border-radius: 0 6px 6px 0;">
            <p style="margin: 0; color: #1e40af; white-space: pre-wrap;">${replyMessage}</p>
        </div>
        
        <p>If you would like to proceed with booking an in-home physiotherapy session, you can do so directly online or by calling us at <strong>${CONTACT_PHONE}</strong>.</p>
        <p>Warm regards,<br>The Movement Science Team</p>
    `;

    const html = generateEmailHTML(title, content, { text: 'Book Home Visit', url: `${WEBSITE_URL}/checkslot` });
    return await enqueueEmail({
        to: patientEmail,
        name: patientName,
        subject: 'Re: Your Physiotherapy Consultation - Movement Science',
        html,
        text: `Consultation response from Movement Science: ${replyMessage}`,
        type: 'call_reply'
    });
};

/**
 * Send Free Phone Consultation Confirmation Email
 */
const sendConsultationConfirmation = async (patientEmail, patientName, phone, preferredTime, area, notes) => {
    if (!patientEmail) return null;
    const title = 'Free Phone Consultation Request - Movement Science';
    const content = `
        <p>Dear ${patientName || 'Patient'},</p>
        <p>Thank you for requesting a free 15-minute consultation with Movement Science.</p>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; margin: 15px 0; border-radius: 6px;">
            <p style="margin: 0 0 6px 0;"><strong>Consultation Details:</strong></p>
            <p style="margin: 0; color: #011d3b;">
                <strong>Contact Phone:</strong> ${phone}<br>
                ${preferredTime ? `<strong>Preferred Contact Window:</strong> ${preferredTime}<br>` : ''}
                ${area ? `<strong>Coverage Area:</strong> ${area}<br>` : ''}
                ${notes ? `<strong>Notes / Symptoms:</strong> ${notes}` : ''}
            </p>
        </div>
        <p>Our Chartered Physiotherapy specialist will call you directly at <strong>${phone}</strong>.</p>
        <p>If you have any urgent questions or wish to book a home visit immediately, please call us at <strong>${CONTACT_PHONE}</strong>.</p>
        <p>Warm regards,<br>The Movement Science Team</p>
    `;
    const html = generateEmailHTML(title, content, { text: 'View FAQs & Pricing', url: `${WEBSITE_URL}/faq` });
    return await enqueueEmail({
        to: patientEmail,
        name: patientName,
        subject: title,
        html,
        text: `Dear ${patientName}, Thank you for requesting a free 15-minute consultation with Movement Science. Our specialist will call you at ${phone}.`,
        type: 'consultation_request'
    });
};

/**
 * Send Custom Email (Notification Center) via Queue
 */
const sendCustomEmail = async (recipientEmail, recipientName, subject, messageBody, groupName = null) => {
    if (!recipientEmail || !subject || !messageBody) {
        throw new Error('Recipient email, subject, and message are required');
    }

    const content = `
        <p style="font-size:16px;line-height:1.6;color:#333;">Dear ${recipientName || 'Valued Patient'},</p>
        <p style="font-size:16px;line-height:1.6;color:#333;">${messageBody.replace(/\n/g, '<br>')}</p>
        <p style="font-size:16px;line-height:1.6;color:#333;margin-top:24px;">Warm regards,<br><strong>Movement Science Team</strong></p>
    `;

    const html = generateEmailHTML(subject, content, {
        url: WEBSITE_URL,
        text: 'Visit Our Website'
    });

    return await enqueueEmail({
        to: recipientEmail,
        name: recipientName,
        subject,
        html,
        text: messageBody,
        type: groupName ? 'group' : 'individual',
        groupName
    });
};

/**
 * Generate a reschedule JWT token for an appointment
 */
const generateRescheduleToken = (appointmentId, table, phone) => {
    return jwt.sign({ appointmentId, table, phone }, JWT_SECRET, { expiresIn: '7d' });
};

/**
 * Verify a reschedule JWT token
 */
const verifyRescheduleToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (e) {
        return null;
    }
};

module.exports = {
    sendBookingConfirmation,
    sendAdminBookingAlert,
    sendStatusUpdate,
    sendCallRequestReply,
    sendConsultationConfirmation,
    sendCustomEmail,
    generateRescheduleToken,
    verifyRescheduleToken,
    retryEmail,
    getQueueStats
};
