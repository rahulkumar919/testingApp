'use strict';

const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const { sendOtp, verifyOtp } = require('../utils/otpHelper');
const { generateToken } = require('../middlewares/auth.middleware');
const { success, error } = require('../utils/responseHelper');
const { isDeviceBlocked } = require('../utils/deviceBlock');

// POST /api/auth/send-otp
const sendOtpHandler = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { phone } = req.body;
    await sendOtp(phone);

    return success(res, process.env.NODE_ENV !== 'production'
      ? 'Development OTP is 1234.'
      : 'OTP sent successfully.');
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-otp
const verifyOtpHandler = async (req, res, next) => {
  try {
    if (await isDeviceBlocked(req)) {
      return error(res, 'Device blocked', 403);
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { phone, otp } = req.body;
    const result = await verifyOtp(phone, otp);

    if (!result.valid) {
      return error(res, result.message, 400);
    }

    // Find or create user
    let user = await User.findOne({ phone });
    const isNewUser = !user;

    if (!user) {
      user = await User.create({ phone, isVerified: true });
    } else {
      user.isVerified = true;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const token = generateToken(user._id, user.role);

    return success(res, isNewUser ? 'Account created successfully.' : 'Login successful.', {
      token,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        walletBalance: user.walletBalance,
        walletBalanceRupees: user.walletBalance / 100,
        hasMpin: user.hasMpin,
        isNewUser,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/setup-mpin
const setupMpin = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { mpin } = req.body;
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(mpin, salt);

    await User.findByIdAndUpdate(req.userId, {
      passwordHash: hash,
      hasMpin: true,
    });

    return success(res, 'MPIN set up successfully.');
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/mpin-login
const mpinLogin = async (req, res, next) => {
  try {
    if (await isDeviceBlocked(req)) {
      return error(res, 'Device blocked', 403);
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { phone, mpin } = req.body;
    const user = await User.findOne({ phone });

    if (!user) {
      return error(res, 'User not found. Please register first.', 404);
    }

    if (user.isBlocked) {
      return error(res, 'Your account has been blocked. Contact support.', 403);
    }

    if (!user.hasMpin || !user.passwordHash) {
      return error(res, 'MPIN not set up. Please login with OTP first.', 400);
    }

    const isMatch = await bcrypt.compare(mpin, user.passwordHash);
    if (!isMatch) {
      return error(res, 'Incorrect MPIN. Please try again.', 401);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user._id, user.role);

    return success(res, 'Login successful.', {
      token,
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        walletBalance: user.walletBalance,
        walletBalanceRupees: user.walletBalance / 100,
        hasMpin: true,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-token
const verifyToken = async (req, res, next) => {
  try {
    const user = req.user;
    return success(res, 'Token is valid.', {
      user: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        walletBalance: user.walletBalance,
        walletBalanceRupees: user.walletBalance / 100,
        hasMpin: user.hasMpin,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-mpin
const forgotMpin = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { phone } = req.body;
    const user = await User.findOne({ phone });

    if (!user) {
      return error(res, 'No account found with this phone number.', 404);
    }

    await sendOtp(phone);
    return success(res, 'OTP sent for MPIN reset. Check console for mock OTP.');
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-mpin
const resetMpin = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { phone, otp, newMpin } = req.body;
    const result = await verifyOtp(phone, otp);

    if (!result.valid) {
      return error(res, result.message, 400);
    }

    const user = await User.findOne({ phone });
    if (!user) {
      return error(res, 'User not found.', 404);
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newMpin, salt);

    await User.findByIdAndUpdate(user._id, {
      passwordHash: hash,
      hasMpin: true,
    });

    return success(res, 'MPIN reset successfully. Please login with your new MPIN.');
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/change-mpin
const changeMpin = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { oldMpin, newMpin } = req.body;
    const user = await User.findById(req.userId);

    if (!user.hasMpin || !user.passwordHash) {
      return error(res, 'MPIN not set up yet.', 400);
    }

    const isMatch = await bcrypt.compare(oldMpin, user.passwordHash);
    if (!isMatch) {
      return error(res, 'Current MPIN is incorrect.', 401);
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newMpin, salt);

    await User.findByIdAndUpdate(req.userId, { passwordHash: hash });

    return success(res, 'MPIN changed successfully.');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  sendOtpHandler,
  verifyOtpHandler,
  setupMpin,
  mpinLogin,
  verifyToken,
  forgotMpin,
  resetMpin,
  changeMpin,
};
