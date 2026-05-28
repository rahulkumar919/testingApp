'use strict';

const mongoose = require('mongoose');
const Bet = require('../models/Bet');
const Transaction = require('../models/Transaction');
const { success } = require('../utils/responseHelper');
const { BET_STATUS, TRANSACTION_TYPES, TRANSACTION_STATUS, DEFAULT_GAME_RATES } = require('../constants');
const { getRateForGameType } = require('../utils/gameLogic');

const buildDateMatch = (from, to, field = 'createdAt') => {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = field === 'betDate' ? from : new Date(from);
  if (to) range.$lte = field === 'betDate' ? to : new Date(`${to}T23:59:59`);
  return { [field]: range };
};

const marketWinBid = async (req, res, next) => {
  try {
    const report = await Bet.aggregate([
      { $match: buildDateMatch(req.query.from, req.query.to, 'betDate') },
      { $group: { _id: '$gameId', bidAmount: { $sum: '$amount' }, winAmount: { $sum: '$winAmount' }, bids: { $sum: 1 } } },
      { $lookup: { from: 'games', localField: '_id', foreignField: '_id', as: 'market' } },
      { $unwind: { path: '$market', preserveNullAndEmptyArrays: true } },
      { $project: { marketName: '$market.name', bidAmount: 1, winAmount: 1, profitLoss: { $subtract: ['$bidAmount', '$winAmount'] }, bids: 1 } },
      { $sort: { bidAmount: -1 } },
    ]);
    return success(res, 'Market win/bid report fetched.', report);
  } catch (err) { next(err); }
};

const passthroughWinBid = (label) => async (req, res, next) => {
  try {
    const report = await Bet.aggregate([
      { $match: buildDateMatch(req.query.from, req.query.to, 'betDate') },
      { $group: { _id: '$gameId', bidAmount: { $sum: '$amount' }, winAmount: { $sum: '$winAmount' }, bids: { $sum: 1 } } },
      { $project: { bidAmount: 1, winAmount: 1, profitLoss: { $subtract: ['$bidAmount', '$winAmount'] }, bids: 1 } },
      { $sort: { bidAmount: -1 } },
    ]);
    return success(res, `${label} report fetched.`, report);
  } catch (err) { next(err); }
};

const profitLoss = async (req, res, next) => {
  try {
    const match = buildDateMatch(req.query.from, req.query.to, 'betDate');
    if (req.query.market) match.gameId = new mongoose.Types.ObjectId(req.query.market);
    const report = await Bet.aggregate([
      { $match: match },
      { $group: { _id: { gameId: '$gameId', date: '$betDate' }, bidAmount: { $sum: '$amount' }, winAmount: { $sum: '$winAmount' }, totalBids: { $sum: 1 } } },
      { $project: { bidAmount: 1, winAmount: 1, totalBids: 1, profitLoss: { $subtract: ['$bidAmount', '$winAmount'] } } },
      { $sort: { '_id.date': -1 } },
    ]);
    return success(res, 'Profit/loss report fetched.', report);
  } catch (err) { next(err); }
};

const winnerPrediction = async (req, res, next) => {
  try {
    const { gameId, date, session } = req.query;
    const match = { status: BET_STATUS.PENDING };
    if (gameId) match.gameId = new mongoose.Types.ObjectId(gameId);
    if (date) match.betDate = date;
    if (session) match.session = session;

    const rows = await Bet.aggregate([
      { $match: match },
      { $group: { _id: { number: '$number', gameType: '$gameType' }, totalBidAmount: { $sum: '$amount' }, totalBidders: { $addToSet: '$userId' } } },
      { $sort: { totalBidAmount: -1 } },
    ]);

    const numbers = [];
    for (const row of rows) {
      const rate = DEFAULT_GAME_RATES[row._id.gameType] || await getRateForGameType(row._id.gameType);
      const estimatedPayout = row.totalBidAmount * rate;
      numbers.push({
        number: row._id.number,
        gameType: row._id.gameType,
        totalBidAmount: row.totalBidAmount,
        totalBidders: row.totalBidders.length,
        estimatedPayout,
        riskLevel: estimatedPayout >= 100000 ? 'high' : estimatedPayout >= 25000 ? 'medium' : 'low',
      });
    }

    const sorted = numbers.sort((a, b) => b.estimatedPayout - a.estimatedPayout);
    return success(res, 'Winner prediction fetched.', {
      numbers: sorted,
      safeNumbers: sorted.filter((n) => n.riskLevel === 'low').slice(0, 20),
    });
  } catch (err) { next(err); }
};

const winningHistory = async (req, res, next) => {
  try {
    const match = { status: BET_STATUS.WON, ...buildDateMatch(req.query.from, req.query.to, 'betDate') };
    if (req.query.market) match.gameId = req.query.market;
    if (req.query.userId) match.userId = req.query.userId;
    const bets = await Bet.find(match).populate('userId', 'name phone').populate('gameId', 'name').sort({ resultDeclaredAt: -1 });
    return success(res, 'Winning history fetched.', bets);
  } catch (err) { next(err); }
};

const customerSell = async (req, res, next) => {
  try {
    const match = buildDateMatch(req.query.from, req.query.to, 'betDate');
    if (req.query.userId) match.userId = new mongoose.Types.ObjectId(req.query.userId);
    const rows = await Bet.aggregate([
      { $match: match },
      { $group: { _id: '$userId', totalBids: { $sum: 1 }, totalBidAmount: { $sum: '$amount' }, totalWinAmount: { $sum: '$winAmount' } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { totalBids: 1, totalBidAmount: 1, totalWinAmount: 1, profitLoss: { $subtract: ['$totalBidAmount', '$totalWinAmount'] }, 'user.name': 1, 'user.phone': 1 } },
      { $sort: { totalBidAmount: -1 } },
    ]);
    return success(res, 'Customer sell report fetched.', rows);
  } catch (err) { next(err); }
};

const bidArchive = async (req, res, next) => {
  try {
    const bets = await Bet.find(buildDateMatch(req.query.from, req.query.to, 'betDate')).populate('userId', 'name phone').populate('gameId', 'name').sort({ createdAt: -1 });
    return success(res, 'Bid archive fetched.', bets);
  } catch (err) { next(err); }
};

const bidHistory = async (req, res, next) => {
  try {
    const match = buildDateMatch(req.query.from, req.query.to, 'betDate');
    if (req.query.status) match.status = req.query.status;
    if (req.query.market) match.gameId = new mongoose.Types.ObjectId(req.query.market);
    if (req.query.gameId) match.gameId = new mongoose.Types.ObjectId(req.query.gameId);
    if (req.query.userId) match.userId = new mongoose.Types.ObjectId(req.query.userId);
    if (req.query.gameType) match.gameType = req.query.gameType;
    if (req.query.minAmount) match.amount = { $gte: Number(req.query.minAmount) * 100 };
    const bets = await Bet.find(match)
      .populate('userId', 'name phone')
      .populate('gameId', 'name')
      .sort({ createdAt: -1 })
      .limit(500);
    return success(res, 'Bid history fetched.', bets);
  } catch (err) { next(err); }
};

const transactionReport = (type, label) => async (req, res, next) => {
  try {
    const match = { type, ...buildDateMatch(req.query.from, req.query.to) };
    if (req.query.status) match.status = req.query.status;
    if (req.query.search) {
      const users = await mongoose.model('User').find({
        $or: [
          { phone: { $regex: req.query.search, $options: 'i' } },
          { name: { $regex: req.query.search, $options: 'i' } },
        ],
      }).select('_id');
      match.userId = { $in: users.map((u) => u._id) };
    }
    const rows = await Transaction.find(match)
      .populate('userId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(500);
    return success(res, `${label} fetched.`, rows);
  } catch (err) { next(err); }
};

module.exports = {
  marketWinBid,
  starlineWinBid: passthroughWinBid('Starline win/bid'),
  jackpotWinBid: passthroughWinBid('Jackpot win/bid'),
  profitLoss,
  winnerPrediction,
  winningHistory,
  customerSell,
  bidArchive,
  bidHistory,
  depositTransactions: transactionReport(TRANSACTION_TYPES.DEPOSIT, 'Deposit transactions'),
  withdrawTransactions: transactionReport(TRANSACTION_TYPES.WITHDRAWAL, 'Withdraw transactions'),
};
