'use strict';

const { validationResult } = require('express-validator');
const Result = require('../models/Result');
const Game = require('../models/Game');
const Notification = require('../models/Notification');
const { success, error, getTodayDate, paginate } = require('../utils/responseHelper');
const { calculateWinners } = require('../utils/winCalculator');
const { panaToDigit } = require('../utils/gameLogic');
const { getIO } = require('../socket');

// GET /api/results
const getResults = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, gameId, date, startDate, endDate } = req.query;
    const skip = (page - 1) * limit;

    const query = {};
    if (gameId) query.gameId = gameId;
    if (date) query.date = date;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = startDate;
      if (endDate) query.date.$lte = endDate;
    }

    const [results, total] = await Promise.all([
      Result.find(query)
        .populate('gameId', 'name openTime closeTime')
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Result.countDocuments(query),
    ]);

    return success(res, 'Results fetched.', results, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
};

// POST /api/results/declare (admin only)
const declareResult = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return error(res, 'Validation failed', 400, errors.array());
    }

    const { gameId, session, pana, date } = req.body;
    const resultDate = date || getTodayDate();

    // Validate game
    const game = await Game.findById(gameId);
    if (!game) return error(res, 'Game not found.', 404);

    // Validate pana (3 digits)
    if (!/^\d{3}$/.test(pana)) {
      return error(res, 'Pana must be a 3-digit number.', 400);
    }

    const digit = panaToDigit(pana);

    // Find or create result record for this game+date
    let result = await Result.findOne({ gameId, date: resultDate });
    if (!result) {
      result = new Result({ gameId, date: resultDate });
    }

    if (session === 'open') {
      if (result.isOpenDeclared) {
        return error(res, 'Open result already declared for today.', 409);
      }
      result.openResult = pana;
      result.openDigit = digit;
      result.isOpenDeclared = true;
    } else if (session === 'close') {
      if (result.isCloseDeclared) {
        return error(res, 'Close result already declared for today.', 409);
      }
      result.closeResult = pana;
      result.closeDigit = digit;
      result.isCloseDeclared = true;

      // Calculate jodi if open is also declared
      if (result.openDigit) {
        result.jodiResult = result.openDigit + digit;
      }
    }

    result.declaredBy = req.userId;
    result.declaredAt = new Date();
    await result.save();

    // Update game's result fields
    await Game.findByIdAndUpdate(gameId, {
      ...(session === 'open' ? { openResult: pana } : { closeResult: pana }),
    });

    // Calculate winners
    const winResult = await calculateWinners(gameId, result.toObject(), session);

    // Emit socket event to all users
    try {
      const io = getIO();
      io.emit('result_declared', {
        gameId,
        gameName: game.name,
        session,
        pana,
        digit,
        jodiResult: result.jodiResult,
        date: resultDate,
        totalWinners: winResult.totalWinners,
        totalPayout: winResult.totalPayout / 100,
      });

      // Emit to game room
      io.to(`game_${gameId}`).emit('result_declared', {
        gameId,
        gameName: game.name,
        session,
        pana,
        digit,
        date: resultDate,
      });

      // Emit individual balance updates to winners
      for (const txn of winResult.winningTransactions) {
        io.to(`user_${txn.userId}`).emit('balance_updated', {
          userId: txn.userId,
          newBalance: txn.balanceAfter / 100,
          change: txn.amount / 100,
          reason: 'winning',
        });
      }

      // Emit notifications
      for (const notif of winResult.notifications) {
        io.to(`user_${notif.userId}`).emit('new_notification', {
          title: notif.title,
          message: notif.message,
          type: notif.type,
        });
      }
    } catch (_) {}

    // Broadcast result notification to all users
    await Notification.create({
      userId: null,
      title: `${game.name} Result Declared`,
      message: `${game.name} ${session} result: ${pana} (Digit: ${digit})${result.jodiResult ? ` | Jodi: ${result.jodiResult}` : ''}`,
      type: 'result',
      isBroadcast: true,
      data: { gameId, session, pana, digit, jodiResult: result.jodiResult },
    });

    return success(res, 'Result declared successfully.', {
      result,
      winners: {
        totalWinners: winResult.totalWinners,
        totalPayout: winResult.totalPayout / 100,
        totalLosers: winResult.totalLosers,
        processedBets: winResult.processedBets,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getResults, declareResult };
