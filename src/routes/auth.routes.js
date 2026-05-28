'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/auth.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

// OTP rate limiter: max 3 requests per phone per 10 minutes
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  keyGenerator: (req) => req.body.phone || req.ip,
  message: { success: false, message: 'Too many OTP requests. Please wait 10 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validators
const phoneValidator = body('phone')
  .trim()
  .matches(/^[6-9]\d{9}$/)
  .withMessage('Enter a valid 10-digit Indian phone number');

const mpinValidator = body('mpin')
  .isLength({ min: 4, max: 6 })
  .isNumeric()
  .withMessage('MPIN must be 4-6 digits');

const otpValidator = body('otp')
  .isLength({ min: 4, max: 6 })
  .isNumeric()
  .withMessage('OTP must be 4-6 digits');

// Routes
router.post('/send-otp', otpLimiter, [phoneValidator], ctrl.sendOtpHandler);

router.post('/verify-otp', [phoneValidator, otpValidator], ctrl.verifyOtpHandler);

router.post('/setup-mpin', authMiddleware, [mpinValidator], ctrl.setupMpin);

router.post('/mpin-login', [phoneValidator, mpinValidator], ctrl.mpinLogin);

router.post('/verify-token', authMiddleware, ctrl.verifyToken);

router.post('/forgot-mpin', otpLimiter, [phoneValidator], ctrl.forgotMpin);

router.post('/reset-mpin', [
  phoneValidator,
  otpValidator,
  body('newMpin').isLength({ min: 4, max: 6 }).isNumeric().withMessage('New MPIN must be 4-6 digits'),
], ctrl.resetMpin);

router.post('/change-mpin', authMiddleware, [
  body('oldMpin').isLength({ min: 4, max: 6 }).isNumeric(),
  body('newMpin').isLength({ min: 4, max: 6 }).isNumeric(),
], ctrl.changeMpin);

module.exports = router;
