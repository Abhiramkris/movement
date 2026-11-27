const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { body } = require('express-validator');

// Import Controllers
const adminAuthController = require('../controllers/adminAuthController');
const adminAppointmentsController = require('../controllers/adminAppointmentsController');
const adminPatientsController = require('../controllers/adminPatientsController');
const adminCallsController = require('../controllers/adminCallsController');
const adminNotificationsController = require('../controllers/adminNotificationsController');
const adminRescheduleController = require('../controllers/adminRescheduleController');
const adminAuditController = require('../controllers/adminAuditController');
const adminSlotsController = require('../controllers/adminSlotsController');

// ──────────────────────────────────────────────
// AUTHENTICATION
// ──────────────────────────────────────────────
router.get('/login', adminAuthController.getLoginPage);

router.post('/login',
    authLimiter,
    [
        body('username').trim().notEmpty().withMessage('Username is required').escape(),
        body('password').trim().notEmpty().withMessage('Password is required')
    ],
    adminAuthController.login
);

router.get('/logout', adminAuthController.logout);

// ──────────────────────────────────────────────
// DASHBOARD & APPOINTMENTS
// ──────────────────────────────────────────────
router.get('/dashboard', requireAdmin, adminAppointmentsController.getDashboard);
router.get('/api/appointments', requireAdmin, adminAppointmentsController.getAppointmentsApi);
router.get('/api/past-visits', requireAdmin, adminAppointmentsController.getPastVisits);
router.post('/api/appointments/delete-past', requireAdmin, adminAppointmentsController.deletePastAppointments);
router.get('/api/patient/:phone/history', requireAdmin, adminAppointmentsController.getPatientHistory);
router.post('/api/appointments/:id/reschedule', requireAdmin, adminAppointmentsController.rescheduleAppointment);

router.post('/api/appointment/:id/notes',
    requireAdmin,
    [
        body('clinical_notes.s').trim().optional({ checkFalsy: true }),
        body('clinical_notes.o').trim().optional({ checkFalsy: true }),
        body('clinical_notes.ap').trim().optional({ checkFalsy: true }),
        body('date').trim().optional({ checkFalsy: true }),
        body('slot').trim().optional({ checkFalsy: true }),
        body('status').trim().notEmpty().withMessage('Status is required')
    ],
    adminAppointmentsController.updateAppointmentNotes
);

router.post('/approve', requireAdmin, adminAppointmentsController.approveAppointment);
router.post('/delete', requireAdmin, adminAppointmentsController.deleteAppointment);

// ──────────────────────────────────────────────
// SLOT MANAGEMENT (Admin slot creation, blocking, and availability)
// ──────────────────────────────────────────────
router.get('/api/slots', requireAdmin, adminSlotsController.getSlotsForDate);
router.post('/api/slots/add',
    requireAdmin,
    [
        body('date').trim().notEmpty().withMessage('Date is required'),
        body('slot').trim().notEmpty().withMessage('Slot is required')
    ],
    adminSlotsController.addSlot
);
router.post('/api/slots/delete',
    requireAdmin,
    [
        body('date').trim().notEmpty().withMessage('Date is required'),
        body('slot').trim().notEmpty().withMessage('Slot is required')
    ],
    adminSlotsController.deleteOrReleaseSlot
);

// ──────────────────────────────────────────────
// CALL REQUESTS
// ──────────────────────────────────────────────
router.get('/call', requireAdmin, adminCallsController.getCallsPage);
router.post('/call/status/:id', requireAdmin, adminCallsController.updateCallStatus);
router.post('/call/reply/:id', requireAdmin, adminCallsController.replyCall);
router.post('/call/delete/:id', requireAdmin, adminCallsController.deleteCall);

// ──────────────────────────────────────────────
// PATIENTS
// ──────────────────────────────────────────────
router.get('/patients', requireAdmin, adminPatientsController.getPatientsPage);
router.get('/api/patients/search', requireAdmin, adminPatientsController.searchPatients);
router.get('/api/patients/:identifier/detail', requireAdmin, adminPatientsController.getPatientDetail);
router.post('/api/patients/:identifier/edit',
    requireAdmin,
    [
        body('name').trim().notEmpty().withMessage('Name is required'),
        body('phone').trim().optional({ checkFalsy: true }),
        body('email').trim().optional({ checkFalsy: true }).isEmail().withMessage('Valid email required'),
        body('address').trim().optional({ checkFalsy: true }),
        body('city').trim().optional({ checkFalsy: true })
    ],
    adminPatientsController.updatePatientDetails
);

// ──────────────────────────────────────────────
// NOTIFICATIONS & GROUPS
// ──────────────────────────────────────────────
router.get('/notifications', requireAdmin, adminNotificationsController.getNotificationsPage);
router.post('/api/notifications/send', requireAdmin, adminNotificationsController.sendNotification);
router.post('/api/notifications/send-group', requireAdmin, adminNotificationsController.sendGroupNotification);
router.post('/api/notifications/groups', requireAdmin, adminNotificationsController.createGroup);
router.get('/api/notifications/groups/:id/members', requireAdmin, adminNotificationsController.getGroupMembers);
router.post('/api/notifications/groups/:id/members', requireAdmin, adminNotificationsController.ensureUniqueEmails, adminNotificationsController.addGroupMembers);
router.post('/api/notifications/groups/:id/members/remove', requireAdmin, adminNotificationsController.removeGroupMember);
router.post('/api/notifications/groups/:id/delete', requireAdmin, adminNotificationsController.deleteGroup);

// Email Queue Management & Direct Testing APIs
router.get('/api/email/queue', requireAdmin, adminNotificationsController.getEmailQueueApi);
router.post('/api/email/retry/:id', requireAdmin, adminNotificationsController.retryEmailApi);
router.post('/api/email/test', requireAdmin, adminNotificationsController.sendTestEmailApi);

// ──────────────────────────────────────────────
// RESCHEDULE REQUESTS
// ──────────────────────────────────────────────
router.get('/api/reschedule-requests', requireAdmin, adminRescheduleController.getRescheduleRequests);
router.post('/api/reschedule-requests/:id/approve', requireAdmin, adminRescheduleController.approveRescheduleRequest);
router.post('/api/reschedule-requests/:id/reject', requireAdmin, adminRescheduleController.rejectRescheduleRequest);

// ──────────────────────────────────────────────
// SETTINGS & AUDIT LOGS
// ──────────────────────────────────────────────
router.post('/api/settings', requireAdmin, adminAuditController.updateSettings);
router.get('/api/audit-logs', requireAdmin, adminAuditController.getAuditLogs);

module.exports = router;
