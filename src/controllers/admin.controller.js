'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const Game = require('../models/Game');
const Bet = require('../models/Bet');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const AppSettings = require('../models/AppSettings');
const { success, error, paginate, getTodayDate, rupeesToPaise } = require('../utils/responseHelper');
const { TRANSACTION_TYPES, TRANSACTION_STATUS, BET_STATUS } = require('../constants');
const { getIO } = require('../socket');
const { applyDepositBonus } = require('../utils/depositBonus');

// ── USER MANAGEMENT ──

const createUser = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { name = '', phone, password, walletBalance = 0 } = req.body;
    const existing = await User.findOne({ phone });
    if (existing) {
      return error(res, 'User with this phone number already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      phone,
      passwordHash,
      hasMpin: true,
      isVerified: true,
      walletBalance: rupeesToPaise(walletBalance),
    });

    const plainUser = user.toObject();
    delete plainUser.passwordHash;

    return success(res, 'User created successfully.', {
      ...plainUser,
      walletBalanceRupees: user.walletBalance / 100,
    }, 201);
  } catch (err) {
    next(err);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role, isBlocked } = req.query;
    const skip = (page - 1) * limit;

    const query = { role: { $ne: 'admin' } };
    if (search) {
      query.$or = [
        { phone: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
      ];
    }
    if (role) query.role = role;
    if (isBlocked !== undefined) query.isBlocked = isBlocked === 'true';

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    const formatted = users.map((u) => ({
      ...u.toObject(),
      walletBalanceRupees: u.walletBalance / 100,
    }));

    return success(res, 'Users fetched.', formatted, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) return error(res, 'User not found.', 404);

    const [recentBets, recentTransactions] = await Promise.all([
      Bet.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10).populate('gameId', 'name'),
      Transaction.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10),
    ]);

    return success(res, 'User details fetched.', {
      user: { ...user.toObject(), walletBalanceRupees: user.walletBalance / 100 },
      recentBets: recentBets.map((b) => ({ ...b.toObject(), amountRupees: b.amount / 100 })),
      recentTransactions: recentTransactions.map((t) => ({ ...t.toObject(), amountRupees: t.amount / 100 })),
    });
  } catch (err) {
    next(err);
  }
};

const blockUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return error(res, 'User not found.', 404);

    user.isBlocked = !user.isBlocked;
    await user.save();

    if (user.isBlocked) {
      try {
        getIO().to(`user_${user._id}`).emit('account_blocked', {
          message: 'Your account has been blocked. Contact support.',
        });
      } catch (_) {}
    }

    return success(res, `User ${user.isBlocked ? 'blocked' : 'unblocked'} successfully.`, {
      isBlocked: user.isBlocked,
    });
  } catch (err) {
    next(err);
  }
};

const adjustBalance = async (req, res, next) => {
  try {
    const { amount, type, note } = req.body; // type: 'credit' | 'debit'
    const amountPaise = rupeesToPaise(Math.abs(amount));

    const user = await User.findById(req.params.id);
    if (!user) return error(res, 'User not found.', 404);

    const change = type === 'credit' ? amountPaise : -amountPaise;

    if (type === 'debit' && user.walletBalance < amountPaise) {
      return error(res, 'Insufficient user balance.', 400);
    }

    const balanceBefore = user.walletBalance;
    await User.findByIdAndUpdate(user._id, { $inc: { walletBalance: change } });

    await Transaction.create({
      userId: user._id,
      type: TRANSACTION_TYPES.ADJUSTMENT,
      amount: amountPaise,
      status: TRANSACTION_STATUS.APPROVED,
      adminNote: note || `Manual ${type} by admin`,
      description: `Admin balance adjustment: ${type}`,
      balanceBefore,
      balanceAfter: balanceBefore + change,
      approvedBy: req.userId,
      approvedAt: new Date(),
    });

    try {
      const updatedUser = await User.findById(user._id);
      getIO().to(`user_${user._id}`).emit('balance_updated', {
        userId: user._id,
        newBalance: updatedUser.walletBalance / 100,
        change: change / 100,
        reason: 'admin_adjustment',
      });
    } catch (_) {}

    return success(res, 'Balance adjusted successfully.', {
      newBalance: (balanceBefore + change) / 100,
    });
  } catch (err) {
    next(err);
  }
};

// ── GAME MANAGEMENT ──

const adminGetGames = async (req, res, next) => {
  try {
    const games = await Game.find().sort({ sortOrder: 1, name: 1 });
    return success(res, 'Games fetched.', games);
  } catch (err) {
    next(err);
  }
};

const createGame = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const game = await Game.create(req.body);
    return success(res, 'Game created successfully.', game, 201);
  } catch (err) {
    next(err);
  }
};

const updateGame = async (req, res, next) => {
  try {
    const game = await Game.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!game) return error(res, 'Game not found.', 404);

    try {
      getIO().emit('game_status_changed', {
        gameId: game._id,
        gameName: game.name,
        isActive: game.isActive,
      });
    } catch (_) {}

    return success(res, 'Game updated.', game);
  } catch (err) {
    next(err);
  }
};

const deleteGame = async (req, res, next) => {
  try {
    const game = await Game.findByIdAndDelete(req.params.id);
    if (!game) return error(res, 'Game not found.', 404);
    return success(res, 'Game deleted.');
  } catch (err) {
    next(err);
  }
};

const toggleGame = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return error(res, 'Game not found.', 404);

    game.isActive = !game.isActive;
    await game.save();

    try {
      getIO().emit('game_status_changed', {
        gameId: game._id,
        gameName: game.name,
        isActive: game.isActive,
      });
    } catch (_) {}

    return success(res, `Game ${game.isActive ? 'activated' : 'deactivated'}.`, { isActive: game.isActive });
  } catch (err) {
    next(err);
  }
};

// ── FINANCIAL MANAGEMENT ──

const adminGetTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, status, userId, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    const query = {};
    if (type) query.type = type;
    if (status) query.status = status;
    if (userId) query.userId = userId;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate + 'T23:59:59');
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .populate('userId', 'name phone')
        .populate('bankAccountId', 'bankName accountNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Transaction.countDocuments(query),
    ]);

    return success(res, 'Transactions fetched.', transactions.map((t) => ({
      ...t.toObject(),
      amountRupees: t.amount / 100,
    })), 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const approveTransaction = async (req, res, next) => {
  const dbSession = await mongoose.startSession();
  dbSession.startTransaction();

  try {
    const txn = await Transaction.findById(req.params.id).session(dbSession);
    if (!txn) return error(res, 'Transaction not found.', 404);

    if (txn.status !== TRANSACTION_STATUS.PENDING) {
      return error(res, 'Transaction is not pending.', 400);
    }

    const user = await User.findById(txn.userId).session(dbSession);
    if (!user) return error(res, 'User not found.', 404);

    let balanceChange = 0;

    if (txn.type === TRANSACTION_TYPES.DEPOSIT) {
      balanceChange = txn.amount;
    } else if (txn.type === TRANSACTION_TYPES.WITHDRAWAL) {
      if (user.walletBalance < txn.amount) {
        await dbSession.abortTransaction();
        return error(res, 'User has insufficient balance for withdrawal.', 400);
      }
      balanceChange = -txn.amount;
    }

    const balanceBefore = user.walletBalance;
    await User.findByIdAndUpdate(
      txn.userId,
      { $inc: { walletBalance: balanceChange } },
      { session: dbSession }
    );

    txn.status = TRANSACTION_STATUS.APPROVED;
    txn.approvedBy = req.userId;
    txn.approvedAt = new Date();
    txn.balanceBefore = balanceBefore;
    txn.balanceAfter = balanceBefore + balanceChange;
    txn.adminNote = req.body.note || null;
    await txn.save({ session: dbSession });

    let bonusTxn = null;
    if (txn.type === TRANSACTION_TYPES.DEPOSIT) {
      bonusTxn = await applyDepositBonus({
        userId: txn.userId,
        depositAmount: txn.amount,
        approvedBy: req.userId,
        session: dbSession,
      });
    }

    await dbSession.commitTransaction();

    // Notify user
    try {
      const io = getIO();
      io.to(`user_${txn.userId}`).emit('balance_updated', {
        userId: txn.userId,
        newBalance: (balanceBefore + balanceChange) / 100,
        change: balanceChange / 100,
        reason: txn.type,
      });
      io.to(`user_${txn.userId}`).emit('new_notification', {
        title: txn.type === TRANSACTION_TYPES.DEPOSIT ? 'Deposit Approved' : 'Withdrawal Approved',
        message: `Your ${txn.type} of ₹${txn.amount / 100} has been approved.`,
        type: txn.type,
      });
      if (bonusTxn) {
        io.to(`user_${txn.userId}`).emit('balance_updated', {
          userId: txn.userId,
          newBalance: bonusTxn.balanceAfter / 100,
          change: bonusTxn.amount / 100,
          reason: 'bonus',
        });
        io.to(`user_${txn.userId}`).emit('new_notification', {
          title: 'Deposit Bonus Credited',
          message: `Bonus of ₹${bonusTxn.amount / 100} has been added to your wallet.`,
          type: 'deposit',
        });
      }
    } catch (_) {}

    // Create notification record
    await Notification.create({
      userId: txn.userId,
      title: txn.type === TRANSACTION_TYPES.DEPOSIT ? 'Deposit Approved ✅' : 'Withdrawal Approved ✅',
      message: `Your ${txn.type} of ₹${txn.amount / 100} has been approved.`,
      type: txn.type === TRANSACTION_TYPES.DEPOSIT ? 'deposit' : 'withdrawal',
    });

    return success(res, 'Transaction approved.', {
      ...txn.toObject(),
      amountRupees: txn.amount / 100,
      bonus: bonusTxn ? { ...bonusTxn.toObject(), amountRupees: bonusTxn.amount / 100 } : null,
    });
  } catch (err) {
    await dbSession.abortTransaction();
    next(err);
  } finally {
    dbSession.endSession();
  }
};

const rejectTransaction = async (req, res, next) => {
  try {
    const { note } = req.body;
    const txn = await Transaction.findById(req.params.id);
    if (!txn) return error(res, 'Transaction not found.', 404);

    if (txn.status !== TRANSACTION_STATUS.PENDING) {
      return error(res, 'Transaction is not pending.', 400);
    }

    txn.status = TRANSACTION_STATUS.REJECTED;
    txn.adminNote = note || 'Rejected by admin';
    txn.approvedBy = req.userId;
    txn.approvedAt = new Date();
    await txn.save();

    await Notification.create({
      userId: txn.userId,
      title: 'Transaction Rejected ❌',
      message: `Your ${txn.type} of ₹${txn.amount / 100} was rejected. Reason: ${note || 'Contact support'}`,
      type: txn.type === TRANSACTION_TYPES.DEPOSIT ? 'deposit' : 'withdrawal',
    });

    try {
      getIO().to(`user_${txn.userId}`).emit('new_notification', {
        title: 'Transaction Rejected',
        message: `Your ${txn.type} of ₹${txn.amount / 100} was rejected.`,
        type: 'system',
      });
    } catch (_) {}

    return success(res, 'Transaction rejected.');
  } catch (err) {
    next(err);
  }
};

// ── REPORTS ──

const dailyReport = async (req, res, next) => {
  try {
    const date = req.query.date || getTodayDate();

    const [betsAgg, depositsAgg, withdrawalsAgg] = await Promise.all([
      Bet.aggregate([
        { $match: { betDate: date } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            totalWinAmount: { $sum: '$winAmount' },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { type: TRANSACTION_TYPES.DEPOSIT, status: TRANSACTION_STATUS.APPROVED, createdAt: { $gte: new Date(date), $lte: new Date(date + 'T23:59:59') } } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { type: TRANSACTION_TYPES.WITHDRAWAL, status: TRANSACTION_STATUS.APPROVED, createdAt: { $gte: new Date(date), $lte: new Date(date + 'T23:59:59') } } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } },
      ]),
    ]);

    const betsMap = {};
    betsAgg.forEach((b) => { betsMap[b._id] = b; });

    const totalCollection = (betsMap.pending?.totalAmount || 0) + (betsMap.won?.totalAmount || 0) + (betsMap.lost?.totalAmount || 0);
    const totalPayout = betsMap.won?.totalWinAmount || 0;
    const profit = totalCollection - totalPayout;

    return success(res, 'Daily report fetched.', {
      date,
      bets: {
        total: Object.values(betsMap).reduce((s, b) => s + b.count, 0),
        pending: betsMap.pending?.count || 0,
        won: betsMap.won?.count || 0,
        lost: betsMap.lost?.count || 0,
        totalCollectionRupees: totalCollection / 100,
        totalPayoutRupees: totalPayout / 100,
        profitRupees: profit / 100,
      },
      deposits: {
        count: depositsAgg[0]?.count || 0,
        totalRupees: (depositsAgg[0]?.total || 0) / 100,
      },
      withdrawals: {
        count: withdrawalsAgg[0]?.count || 0,
        totalRupees: (withdrawalsAgg[0]?.total || 0) / 100,
      },
    });
  } catch (err) {
    next(err);
  }
};

const gameWiseReport = async (req, res, next) => {
  try {
    const { date = getTodayDate() } = req.query;

    const report = await Bet.aggregate([
      { $match: { betDate: date } },
      {
        $group: {
          _id: { gameId: '$gameId', status: '$status' },
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          totalWinAmount: { $sum: '$winAmount' },
        },
      },
      {
        $group: {
          _id: '$_id.gameId',
          stats: {
            $push: {
              status: '$_id.status',
              count: '$count',
              totalAmount: '$totalAmount',
              totalWinAmount: '$totalWinAmount',
            },
          },
        },
      },
      { $lookup: { from: 'games', localField: '_id', foreignField: '_id', as: 'game' } },
      { $unwind: '$game' },
      { $sort: { 'game.name': 1 } },
    ]);

    return success(res, 'Game-wise report fetched.', report);
  } catch (err) {
    next(err);
  }
};

const userWiseReport = async (req, res, next) => {
  try {
    const { limit = 10, date } = req.query;
    const matchQuery = {};
    if (date) matchQuery.betDate = date;

    const topUsers = await Bet.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$userId',
          totalBets: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          totalWinAmount: { $sum: '$winAmount' },
        },
      },
      { $sort: { totalAmount: -1 } },
      { $limit: parseInt(limit) },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      {
        $project: {
          'user.passwordHash': 0,
        },
      },
    ]);

    return success(res, 'User-wise report fetched.', topUsers.map((u) => ({
      ...u,
      totalAmountRupees: u.totalAmount / 100,
      totalWinAmountRupees: u.totalWinAmount / 100,
    })));
  } catch (err) {
    next(err);
  }
};

// ── SETTINGS ──

const getSettings = async (req, res, next) => {
  try {
    const settings = await AppSettings.find().sort({ key: 1 });
    const settingsMap = {};
    settings.forEach((s) => { settingsMap[s.key] = s.value; });
    return success(res, 'Settings fetched.', settingsMap);
  } catch (err) {
    next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const { key, value } = req.body;
    if (!key) return error(res, 'Setting key is required.', 400);

    const setting = await AppSettings.setValue(key, value, req.userId);

    if (key === 'maintenanceMode') {
      try {
        getIO().emit('maintenance_mode', { enabled: value, message: 'Server is under maintenance.' });
      } catch (_) {}
    }

    return success(res, 'Setting updated.', setting);
  } catch (err) {
    next(err);
  }
};

// ── NOTIFICATIONS ──

const broadcastNotification = async (req, res, next) => {
  try {
    const { title, message, type = 'system', userIds } = req.body;

    if (!title || !message) {
      return error(res, 'Title and message are required.', 400);
    }

    let notifications = [];

    if (userIds && userIds.length > 0) {
      // Send to specific users
      notifications = userIds.map((uid) => ({ userId: uid, title, message, type }));
    } else {
      // Broadcast to all
      notifications = [{ userId: null, title, message, type, isBroadcast: true }];
    }

    await Notification.insertMany(notifications);

    // Emit via socket
    try {
      const io = getIO();
      if (userIds && userIds.length > 0) {
        userIds.forEach((uid) => {
          io.to(`user_${uid}`).emit('new_notification', { title, message, type });
        });
      } else {
        io.emit('new_notification', { title, message, type });
      }
    } catch (_) {}

    return success(res, 'Notification broadcast successfully.', { count: notifications.length });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createUser, getUsers, getUserById, blockUser, adjustBalance,
  adminGetGames, createGame, updateGame, deleteGame, toggleGame,
  adminGetTransactions, approveTransaction, rejectTransaction,
  dailyReport, gameWiseReport, userWiseReport,
  getSettings, updateSettings,
  broadcastNotification,
};
