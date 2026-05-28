'use strict';

const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Bet = require('../models/Bet');
const Game = require('../models/Game');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Result = require('../models/Result');
const AppSettings = require('../models/AppSettings');
const { success, error, getTodayDate, paginate, rupeesToPaise } = require('../utils/responseHelper');
const { validateBetNumber, getRateForGameType } = require('../utils/gameLogic');
const { TRANSACTION_TYPES, TRANSACTION_STATUS, BET_STATUS, DEFAULT_SETTINGS } = require('../constants');
const { getIO } = require('../socket');

// POST /api/bets/place
const placeBets = async (req, res, next) => {
  const dbSession = await mongoose.startSession();
  dbSession.startTransaction();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { gameId, gameType, session, bets } = req.body;

    // Validate game exists and is active
    const game = await Game.findById(gameId);
    if (!game || !game.isActive) {
      return error(res, 'Game not found or inactive.', 404);
    }

    // Check session is open
    const dayName = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][new Date().getDay()];
    if (!game.days.includes(dayName)) {
      return error(res, 'This game does not run today.', 400);
    }

    if (session === 'open' && !game.isOpenSessionActive) {
      return error(res, 'Open session is closed for this game.', 400);
    }
    if (session === 'close' && !game.isCloseSessionActive) {
      return error(res, 'Close session is closed for this game.', 400);
    }

    // Get settings
    const minBet = await AppSettings.getValue('minBet', DEFAULT_SETTINGS.minBet);
    const maxBet = await AppSettings.getValue('maxBet', DEFAULT_SETTINGS.maxBet);

    // Validate each bet
    let totalAmount = 0;
    const validatedBets = [];

    for (const bet of bets) {
      const amountPaise = rupeesToPaise(bet.amount);

      if (amountPaise < minBet) {
        return error(res, `Minimum bet amount is ₹${minBet / 100}.`, 400);
      }
      if (amountPaise > maxBet) {
        return error(res, `Maximum bet amount is ₹${maxBet / 100}.`, 400);
      }

      if (!validateBetNumber(gameType, bet.number, session)) {
        return error(res, `Invalid number "${bet.number}" for game type "${gameType}".`, 400);
      }

      totalAmount += amountPaise;
      validatedBets.push({ number: bet.number, amount: amountPaise });
    }

    // Check wallet balance
    const user = await User.findById(req.userId).session(dbSession);
    if (user.walletBalance < totalAmount) {
      return error(res, `Insufficient balance. Required: ₹${totalAmount / 100}, Available: ₹${user.walletBalance / 100}.`, 400);
    }

    const today = getTodayDate();

    // Create bets
    const betDocs = validatedBets.map((b) => ({
      userId: req.userId,
      gameId,
      gameType,
      session,
      number: b.number,
      amount: b.amount,
      status: BET_STATUS.PENDING,
      betDate: today,
    }));

    const createdBets = await Bet.insertMany(betDocs, { session: dbSession });

    // Deduct wallet balance
    const balanceBefore = user.walletBalance;
    await User.findByIdAndUpdate(
      req.userId,
      { $inc: { walletBalance: -totalAmount } },
      { session: dbSession }
    );

    // Create transaction record
    await Transaction.create(
      [{
        userId: req.userId,
        type: TRANSACTION_TYPES.BET_PLACED,
        amount: totalAmount,
        status: TRANSACTION_STATUS.APPROVED,
        description: `${bets.length} bet(s) on ${game.name} - ${gameType}`,
        balanceBefore,
        balanceAfter: balanceBefore - totalAmount,
        approvedAt: new Date(),
      }],
      { session: dbSession }
    );

    await dbSession.commitTransaction();

    // Emit balance update via socket
    try {
      const io = getIO();
      const updatedUser = await User.findById(req.userId);
      io.to(`user_${req.userId}`).emit('balance_updated', {
        userId: req.userId,
        newBalance: updatedUser.walletBalance / 100,
        change: -(totalAmount / 100),
        reason: 'bet_placed',
      });
    } catch (_) {}

    return success(res, `${createdBets.length} bet(s) placed successfully.`, {
      bets: createdBets,
      totalAmount: totalAmount / 100,
      newBalance: (user.walletBalance - totalAmount) / 100,
    }, 201);
  } catch (err) {
    await dbSession.abortTransaction();
    next(err);
  } finally {
    dbSession.endSession();
  }
};

// GET /api/bets/my-bets
const getMyBets = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, date, gameId, status } = req.query;
    const skip = (page - 1) * limit;

    const query = { userId: req.userId };
    if (date) query.betDate = date;
    if (gameId) query.gameId = gameId;
    if (status) query.status = status;

    const [bets, total] = await Promise.all([
      Bet.find(query)
        .populate('gameId', 'name openTime closeTime')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Bet.countDocuments(query),
    ]);

    const formattedBets = bets.map((b) => ({
      ...b.toObject(),
      amountRupees: b.amount / 100,
      winAmountRupees: b.winAmount / 100,
    }));

    return success(res, 'Bets fetched.', formattedBets, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

// GET /api/bets/bid-history
const getBidHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const bets = await Bet.find({ userId: req.userId })
      .populate('gameId', 'name')
      .sort({ betDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Group by date
    const grouped = {};
    bets.forEach((bet) => {
      const date = bet.betDate;
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push({
        ...bet.toObject(),
        amountRupees: bet.amount / 100,
        winAmountRupees: bet.winAmount / 100,
      });
    });

    const total = await Bet.countDocuments({ userId: req.userId });

    return success(res, 'Bid history fetched.', grouped, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

// GET /api/bets/game-results
const getGameResults = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, date } = req.query;
    const skip = (page - 1) * limit;

    const query = { userId: req.userId };
    if (date) query.betDate = date;

    const bets = await Bet.find(query)
      .populate('gameId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Bet.countDocuments(query);

    const summary = {
      totalBets: total,
      totalWon: await Bet.countDocuments({ ...query, status: BET_STATUS.WON }),
      totalLost: await Bet.countDocuments({ ...query, status: BET_STATUS.LOST }),
      totalPending: await Bet.countDocuments({ ...query, status: BET_STATUS.PENDING }),
    };

    return success(res, 'Game results fetched.', {
      bets: bets.map((b) => ({
        ...b.toObject(),
        amountRupees: b.amount / 100,
        winAmountRupees: b.winAmount / 100,
      })),
      summary,
    }, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

module.exports = { placeBets, getMyBets, getBidHistory, getGameResults };
