'use strict';

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const BankAccount = require('../models/BankAccount');
const AppSettings = require('../models/AppSettings');
const { success, error, paginate, rupeesToPaise } = require('../utils/responseHelper');
const { TRANSACTION_TYPES, TRANSACTION_STATUS } = require('../constants');

const view = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const query = { role: 'user' };
    if (search) query.$or = [{ name: { $regex: search, $options: 'i' } }, { phone: { $regex: search, $options: 'i' } }];
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(query).select('name phone walletBalance isBlocked lastLoginAt').sort({ walletBalance: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(query),
    ]);
    return success(res, 'Wallet users fetched.', users, 200, paginate(total, page, limit));
  } catch (err) { next(err); }
};

const edit = async (req, res, next) => {
  try {
    const { userId, type, amount, reason } = req.body;
    const amountPaise = rupeesToPaise(amount);
    const user = await User.findById(userId);
    if (!user) return error(res, 'User not found.', 404);
    if (type === 'debit' && user.walletBalance < amountPaise) return error(res, 'Insufficient balance.', 400);
    const change = type === 'credit' ? amountPaise : -amountPaise;
    const before = user.walletBalance;
    user.walletBalance += change;
    await user.save();
    const txn = await Transaction.create({
      userId,
      type: TRANSACTION_TYPES.ADJUSTMENT,
      amount: amountPaise,
      status: TRANSACTION_STATUS.APPROVED,
      description: reason || `Manual wallet ${type}`,
      adminNote: reason || null,
      approvedBy: req.userId,
      approvedAt: new Date(),
      balanceBefore: before,
      balanceAfter: user.walletBalance,
    });
    return success(res, 'Wallet updated.', { user, transaction: txn });
  } catch (err) { next(err); }
};

const bankSearch = async (req, res, next) => {
  try {
    const account = await BankAccount.findOne({ accountNumber: req.query.account }).populate('userId', 'name phone walletBalance');
    return success(res, 'Bank search complete.', account);
  } catch (err) { next(err); }
};

const fundReport = async (req, res, next) => {
  try {
    const match = { status: TRANSACTION_STATUS.APPROVED };
    if (req.query.from || req.query.to) {
      match.createdAt = {};
      if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) match.createdAt.$lte = new Date(`${req.query.to}T23:59:59`);
    }
    const rows = await Transaction.aggregate([{ $match: match }, { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]);
    return success(res, 'Fund report fetched.', rows);
  } catch (err) { next(err); }
};

const byType = (type, message) => async (req, res, next) => {
  try {
    const rows = await Transaction.find({ type }).populate('userId', 'name phone').sort({ createdAt: -1 });
    return success(res, message, rows);
  } catch (err) { next(err); }
};

const transactionArchive = async (req, res, next) => {
  try {
    const rows = await Transaction.find().populate('userId', 'name phone').sort({ createdAt: -1 }).limit(500);
    return success(res, 'Transaction archive fetched.', rows);
  } catch (err) { next(err); }
};

const depositRequests = async (req, res, next) => byType(TRANSACTION_TYPES.DEPOSIT, 'Deposit requests fetched.')(req, res, next);

const autoAddPoints = async (req, res, next) => {
  try {
    const setting = await AppSettings.setValue('autoAddPoints', req.body, req.userId);
    return success(res, 'Auto add points settings saved.', setting);
  } catch (err) { next(err); }
};

module.exports = {
  view,
  edit,
  bankSearch,
  fundReport,
  withdrawAdminReport: byType(TRANSACTION_TYPES.WITHDRAWAL, 'Manual withdrawal report fetched.'),
  withdrawPgReport: byType(TRANSACTION_TYPES.WITHDRAWAL, 'Payment gateway withdrawal report fetched.'),
  transactionArchive,
  depositRequests,
  autoAddPoints,
};
