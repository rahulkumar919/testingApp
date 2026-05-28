'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { error } = require('../utils/responseHelper');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'Access denied. No token provided.', 401);
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return error(res, 'Token expired. Please login again.', 401);
      }
      return error(res, 'Invalid token.', 401);
    }

    const user = await User.findById(decoded.userId).select('-passwordHash');

    if (!user) {
      return error(res, 'User not found.', 401);
    }

    if (user.isBlocked) {
      return error(res, 'Your account has been blocked. Please contact support.', 403);
    }

    req.user = user;
    req.userId = user._id.toString();
    next();
  } catch (err) {
    return error(res, 'Authentication failed.', 500);
  }
};

/**
 * Generate JWT token
 */
const generateToken = (userId, role) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
};

module.exports = { authMiddleware, generateToken };
