'use strict';

const User = require('../models/User');
const Bet = require('../models/Bet');
const Transaction = require('../models/Transaction');
const BlockedDevice = require('../models/BlockedDevice');
const { success, getTodayDate } = require('../utils/responseHelper');
const { BET_STATUS, TRANSACTION_TYPES, TRANSACTION_STATUS } = require('../constants');

const dateRange = (from, to) => ({
  $gte: new Date(from || getTodayDate()),
  $lte: new Date((to || getTodayDate()) + 'T23:59:59'),
});

const sum = (rows, field = 'total') => rows[0]?.[field] || 0;
const toDateKey = (date) => date.toISOString().slice(0, 10);
const addDays = (date, days) => new Date(date.getTime() + days * 86400000);

const buildDailySeries = ({ from, to, bets, transactions, users }) => {
  const start = new Date(from || getTodayDate());
  const end = new Date(to || from || getTodayDate());
  const byDate = new Map();

  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    byDate.set(toDateKey(cursor), {
      date: toDateKey(cursor),
      betAmount: 0,
      winningAmount: 0,
      depositAmount: 0,
      withdrawAmount: 0,
      betCount: 0,
      newUsers: 0,
    });
  }

  bets.forEach((row) => {
    const item = byDate.get(row._id);
    if (!item) return;
    item.betAmount = row.betAmount || 0;
    item.winningAmount = row.winningAmount || 0;
    item.betCount = row.betCount || 0;
  });

  transactions.forEach((row) => {
    const item = byDate.get(row._id.date);
    if (!item) return;
    if (row._id.type === TRANSACTION_TYPES.DEPOSIT) item.depositAmount = row.amount || 0;
    if (row._id.type === TRANSACTION_TYPES.WITHDRAWAL) item.withdrawAmount = row.amount || 0;
  });

  users.forEach((row) => {
    const item = byDate.get(row._id);
    if (!item) return;
    item.newUsers = row.count || 0;
  });

  return Array.from(byDate.values());
};

const getStats = async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const today = getTodayDate();
    const createdAt = dateRange(from, to);
    const todayCreatedAt = dateRange(today, today);

    const [
      totalUsers,
      bannedUsers,
      totalZeroBalanceUsers,
      walletAgg,
      betAgg,
      winAgg,
      depositAgg,
      withdrawAgg,
      todayRegistered,
      yesterdayRegistered,
      weekRegistered,
      lastWeekRegistered,
      monthRegistered,
      lastMonthRegistered,
      todayActiveUsers,
      todayRegisterWithBalance,
      todayRegisterZeroBalance,
      blockedDeviceIds,
      dailyBetAgg,
      dailyTxnAgg,
      dailyUserAgg,
      gameBetAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ isBlocked: true }),
      User.countDocuments({ walletBalance: 0, role: 'user' }),
      User.aggregate([{ $match: { role: 'user' } }, { $group: { _id: null, total: { $sum: '$walletBalance' } } }]),
      Bet.aggregate([{ $match: { createdAt } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Bet.aggregate([{ $match: { createdAt, status: BET_STATUS.WON } }, { $group: { _id: null, total: { $sum: '$winAmount' } } }]),
      Transaction.aggregate([{ $match: { type: TRANSACTION_TYPES.DEPOSIT, status: TRANSACTION_STATUS.APPROVED, createdAt } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
      Transaction.aggregate([{ $match: { type: TRANSACTION_TYPES.WITHDRAWAL, status: TRANSACTION_STATUS.APPROVED, createdAt } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
      User.countDocuments({ createdAt: todayCreatedAt }),
      User.countDocuments({ createdAt: dateRange(new Date(Date.now() - 86400000).toISOString().slice(0, 10), new Date(Date.now() - 86400000).toISOString().slice(0, 10)) }),
      User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } }),
      User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 14 * 86400000), $lt: new Date(Date.now() - 7 * 86400000) } }),
      User.countDocuments({ createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } }),
      User.countDocuments({ createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1), $lt: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } }),
      User.countDocuments({ lastLoginAt: todayCreatedAt }),
      User.countDocuments({ createdAt: todayCreatedAt, walletBalance: { $gt: 0 } }),
      User.countDocuments({ createdAt: todayCreatedAt, walletBalance: 0 }),
      BlockedDevice.countDocuments(),
      Bet.aggregate([
        { $match: { createdAt } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
            betAmount: { $sum: '$amount' },
            winningAmount: { $sum: '$winAmount' },
            betCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            createdAt,
            status: TRANSACTION_STATUS.APPROVED,
            type: { $in: [TRANSACTION_TYPES.DEPOSIT, TRANSACTION_TYPES.WITHDRAWAL] },
          },
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
              type: '$type',
            },
            amount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
      User.aggregate([
        { $match: { role: 'user', createdAt } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Bet.aggregate([
        { $match: { createdAt } },
        { $group: { _id: '$gameId', betAmount: { $sum: '$amount' }, betCount: { $sum: 1 } } },
        { $sort: { betAmount: -1 } },
        { $limit: 8 },
        { $lookup: { from: 'games', localField: '_id', foreignField: '_id', as: 'game' } },
        { $unwind: { path: '$game', preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, game: { $ifNull: ['$game.name', 'Unknown Game'] }, betAmount: 1, betCount: 1 } },
      ]),
    ]);

    const todayBetAmount = sum(betAgg);
    const todayWinningAmount = sum(winAgg);
    const todayTotalDeposit = sum(depositAgg);
    const todayTotalWithdraw = sum(withdrawAgg);

    return success(res, 'Dashboard stats fetched.', {
      totalUsers,
      todayBetAmount,
      todayWinningAmount,
      todayAmountPaid: todayWinningAmount + todayTotalWithdraw,
      totalWalletBalance: sum(walletAgg),
      todayProfit: todayBetAmount - todayWinningAmount,
      totalZeroBalanceUsers,
      bannedUsers,
      todayTotalDeposit,
      todayTotalWithdraw,
      todayManualDeposit: todayTotalDeposit,
      todayManualWithdraw: todayTotalWithdraw,
      loggedInUsers: todayActiveUsers,
      todayRegisterWithBalance,
      todayRegisterZeroBalance,
      todayActiveUsers,
      blockedDeviceIds,
      registeredUserLog: {
        todayRegistered,
        yesterdayRegistered,
        thisWeek: weekRegistered,
        lastWeek: lastWeekRegistered,
        thisMonth: monthRegistered,
        lastMonth: lastMonthRegistered,
        activeUsers: todayActiveUsers,
      },
      charts: {
        dailySeries: buildDailySeries({ from: from || today, to: to || today, bets: dailyBetAgg, transactions: dailyTxnAgg, users: dailyUserAgg }),
        gameBets: gameBetAgg,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getStats };
