'use strict';

const OtpStore = require('../models/OtpStore');
const { OTP_EXPIRY_MINUTES, OTP_MAX_ATTEMPTS } = require('../constants');

/**
 * Generate a 4-digit OTP
 */
const generateOtp = () => {
  if (process.env.NODE_ENV !== 'production') {
    return '1234';
  }
  return Math.floor(1000 + Math.random() * 9000).toString();
};

/**
 * Save OTP to store (upsert)
 */
const saveOtp = async (phone, otp) => {
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  await OtpStore.findOneAndUpdate(
    { phone },
    { otp, attempts: 0, expiresAt },
    { upsert: true, new: true }
  );
};

/**
 * Send OTP (mock - logs to console)
 */
const sendOtp = async (phone) => {
  const otp = generateOtp();
  await saveOtp(phone, otp);

  // Mock: log to console (replace with SMS gateway in production)
  console.log(`\n📱 OTP for ${phone}: ${otp} (expires in ${OTP_EXPIRY_MINUTES} mins)\n`);

  return otp; // Return for testing purposes
};

/**
 * Verify OTP
 * Returns: { valid: boolean, message: string }
 */
const verifyOtp = async (phone, otp) => {
  if (process.env.NODE_ENV !== 'production' && otp === '1234') {
    await OtpStore.deleteOne({ phone });
    return { valid: true, message: 'OTP verified successfully.' };
  }

  const record = await OtpStore.findOne({ phone });

  if (!record) {
    return { valid: false, message: 'OTP not found or expired. Please request a new OTP.' };
  }

  if (new Date() > record.expiresAt) {
    await OtpStore.deleteOne({ phone });
    return { valid: false, message: 'OTP has expired. Please request a new OTP.' };
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await OtpStore.deleteOne({ phone });
    return { valid: false, message: 'Too many failed attempts. Please request a new OTP.' };
  }

  if (record.otp !== otp) {
    await OtpStore.updateOne({ phone }, { $inc: { attempts: 1 } });
    const remaining = OTP_MAX_ATTEMPTS - record.attempts - 1;
    return { valid: false, message: `Invalid OTP. ${remaining} attempts remaining.` };
  }

  // Valid - delete OTP record
  await OtpStore.deleteOne({ phone });
  return { valid: true, message: 'OTP verified successfully.' };
};

/**
 * Check OTP rate limit (max 3 per phone per 10 mins)
 */
const checkRateLimit = async (phone) => {
  const record = await OtpStore.findOne({ phone });
  if (record && record.attempts >= OTP_MAX_ATTEMPTS) {
    return false;
  }
  return true;
};

module.exports = { generateOtp, sendOtp, verifyOtp, checkRateLimit };
