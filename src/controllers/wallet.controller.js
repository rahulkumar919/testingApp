'use strict';

const { validationResult } = require('express-validator');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const BankAccount = require('../models/BankAccount');
const AppSettings = require('../models/AppSettings');
const { success, error, paginate, rupeesToPaise } = require('../utils/responseHelper');
const { TRANSACTION_TYPES, TRANSACTION_STATUS, DEFAULT_SETTINGS } = require('../constants');

// GET /api/wallet/balance
const getBalance = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('walletBalance');
    return success(res, 'Balance fetched.', {
      balance: user.walletBalance,
      balanceRupees: user.walletBalance / 100,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/wallet/transactions
const getTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, status, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    const query = { userId: req.userId };
    if (type) query.type = type;
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate + 'T23:59:59');
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Transaction.countDocuments(query),
    ]);

    const formatted = transactions.map((t) => ({
      ...t.toObject(),
      amountRupees: t.amount / 100,
    }));

    return success(res, 'Transactions fetched.', formatted, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

// POST /api/wallet/deposit-request
const depositRequest = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { amount } = req.body;
    const amountPaise = rupeesToPaise(amount);

    const minDeposit = await AppSettings.getValue('minDeposit', DEFAULT_SETTINGS.minDeposit);
    if (amountPaise < minDeposit) {
      return error(res, `Minimum deposit is ₹${minDeposit / 100}.`, 400);
    }

    const screenshotPath = req.file ? req.file.path : null;

    const user = await User.findById(req.userId);
    const transaction = await Transaction.create({
      userId: req.userId,
      type: TRANSACTION_TYPES.DEPOSIT,
      amount: amountPaise,
      status: TRANSACTION_STATUS.PENDING,
      paymentScreenshot: screenshotPath,
      description: 'UPI/Bank deposit request',
      balanceBefore: user.walletBalance,
      balanceAfter: user.walletBalance, // Will update on approval
    });

    return success(res, 'Deposit request submitted. Pending admin approval.', {
      transactionId: transaction._id,
      amount: amountPaise / 100,
      status: TRANSACTION_STATUS.PENDING,
    }, 201);
  } catch (err) {
    next(err);
  }
};

// POST /api/wallet/withdraw-request
const withdrawRequest = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { amount, bankAccountId } = req.body;
    const amountPaise = rupeesToPaise(amount);

    const minWithdrawal = await AppSettings.getValue('minWithdrawal', DEFAULT_SETTINGS.minWithdrawal);
    if (amountPaise < minWithdrawal) {
      return error(res, `Minimum withdrawal is ₹${minWithdrawal / 100}.`, 400);
    }

    // Verify bank account belongs to user
    const bankAccount = await BankAccount.findOne({ _id: bankAccountId, userId: req.userId });
    if (!bankAccount) {
      return error(res, 'Bank account not found.', 404);
    }

    const user = await User.findById(req.userId);
    if (user.walletBalance < amountPaise) {
      return error(res, `Insufficient balance. Available: ₹${user.walletBalance / 100}.`, 400);
    }

    const transaction = await Transaction.create({
      userId: req.userId,
      type: TRANSACTION_TYPES.WITHDRAWAL,
      amount: amountPaise,
      status: TRANSACTION_STATUS.PENDING,
      bankAccountId,
      description: `Withdrawal to ${bankAccount.bankName} - ${bankAccount.accountNumber}`,
      balanceBefore: user.walletBalance,
      balanceAfter: user.walletBalance, // Will update on approval
    });

    return success(res, 'Withdrawal request submitted. Pending admin approval.', {
      transactionId: transaction._id,
      amount: amountPaise / 100,
      status: TRANSACTION_STATUS.PENDING,
    }, 201);
  } catch (err) {
    next(err);
  }
};

// GET /api/wallet/bank-accounts
const getBankAccounts = async (req, res, next) => {
  try {
    const accounts = await BankAccount.find({ userId: req.userId }).sort({ isDefault: -1 });
    return success(res, 'Bank accounts fetched.', accounts);
  } catch (err) {
    next(err);
  }
};

// POST /api/wallet/bank-accounts
const addBankAccount = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { bankName, accountNumber, ifscCode, accountHolderName } = req.body;

    // Check if already exists
    const existing = await BankAccount.findOne({ userId: req.userId, accountNumber });
    if (existing) {
      return error(res, 'This bank account is already added.', 409);
    }

    // First account is default
    const count = await BankAccount.countDocuments({ userId: req.userId });
    const account = await BankAccount.create({
      userId: req.userId,
      bankName,
      accountNumber,
      ifscCode: ifscCode.toUpperCase(),
      accountHolderName,
      isDefault: count === 0,
    });

    return success(res, 'Bank account added successfully.', account, 201);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/wallet/bank-accounts/:id
const deleteBankAccount = async (req, res, next) => {
  try {
    const account = await BankAccount.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!account) {
      return error(res, 'Bank account not found.', 404);
    }

    return success(res, 'Bank account deleted.');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBalance,
  getTransactions,
  depositRequest,
  withdrawRequest,
  getBankAccounts,
  addBankAccount,
  deleteBankAccount,
};
