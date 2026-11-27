const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const appointmentController = require('../controllers/appointmentController');

// Add Appointment
router.get('/add-appointment', appointmentController.getAddAppointmentPage);

router.post(
    '/add-appointment',
    [
        body('name').trim().notEmpty().withMessage('Name is required').escape(),
        body('address').trim().notEmpty().withMessage('Address is required').escape(),
        body('email').trim().isEmail().withMessage('Invalid email address').normalizeEmail()
    ],
    appointmentController.createAppointment
);

router.get('/added', appointmentController.getAppointmentAddedPage);

module.exports = router;
