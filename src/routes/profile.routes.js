'use strict';

const express = require('express');
const { body } = require('express-validator');
const { validationResult } = require('express-validator');
const router = express.Router();
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { success, error, paginate } = require('../utils/responseHelper');

router.use(authMiddleware);

// GET /api/profile
router.get('/', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('-passwordHash');
    return success(res, 'Profile fetched.', {
      ...user.toObject(),
      walletBalanceRupees: user.walletBalance / 100,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/profile
router.put('/', [
  body('name').trim().notEmpty().withMessage('Name is required'),
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return error(res, 'Validation failed', 400, errors.array());

    const user = await User.findByIdAndUpdate(
      req.userId,
      { name: req.body.name },
      { new: true }
    ).select('-passwordHash');

    return success(res, 'Profile updated.', user);
  } catch (err) {
    next(err);
  }
});

// GET /api/profile/passbook
router.get('/passbook', async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      Transaction.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Transaction.countDocuments({ userId: req.userId }),
    ]);

    return success(res, 'Passbook fetched.', transactions.map((t) => ({
      ...t.toObject(),
      amountRupees: t.amount / 100,
    })), 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
