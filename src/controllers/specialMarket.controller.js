'use strict';

const Bet = require('../models/Bet');
const SpecialResult = require('../models/SpecialResult');
const { DEFAULT_GAME_RATES } = require('../constants');
const { success, error, paginate, getTodayDate } = require('../utils/responseHelper');
const { panaToDigit } = require('../utils/gameLogic');

const createSpecialMarketController = ({ marketType, gameModel, GameModel }) => {
  const listGames = async (req, res, next) => {
    try {
      const games = await GameModel.find().sort(marketType === 'starline' ? { timeSlot: 1 } : { openTime: 1 });
      return success(res, `${marketType} games fetched.`, games);
    } catch (err) {
      next(err);
    }
  };

  const createGame = async (req, res, next) => {
    try {
      const payload = { ...req.body };
      if (!payload.name && payload.timeSlot) payload.name = payload.timeSlot;
      if (!payload.gameRates) payload.gameRates = { ...DEFAULT_GAME_RATES };
      const game = await GameModel.create(payload);
      return success(res, `${marketType} game created.`, game, 201);
    } catch (err) {
      next(err);
    }
  };

  const updateGame = async (req, res, next) => {
    try {
      const game = await GameModel.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
      if (!game) return error(res, 'Game not found.', 404);
      return success(res, `${marketType} game updated.`, game);
    } catch (err) {
      next(err);
    }
  };

  const deleteGame = async (req, res, next) => {
    try {
      const game = await GameModel.findByIdAndDelete(req.params.id);
      if (!game) return error(res, 'Game not found.', 404);
      return success(res, `${marketType} game deleted.`);
    } catch (err) {
      next(err);
    }
  };

  const getRates = async (req, res, next) => {
    try {
      const game = await GameModel.findById(req.params.id).select('gameRates');
      if (!game) return error(res, 'Game not found.', 404);
      return success(res, 'Rates fetched.', game.gameRates || DEFAULT_GAME_RATES);
    } catch (err) {
      next(err);
    }
  };

  const updateRates = async (req, res, next) => {
    try {
      const gameRates = req.body.gameRates || req.body;
      const game = await GameModel.findByIdAndUpdate(req.params.id, { gameRates }, { new: true, runValidators: true });
      if (!game) return error(res, 'Game not found.', 404);
      return success(res, 'Rates updated.', game.gameRates);
    } catch (err) {
      next(err);
    }
  };

  const declareResult = async (req, res, next) => {
    try {
      const { gameId, pana, date, session = marketType === 'jackpot' ? 'close' : 'single' } = req.body;
      if (!/^\d{3}$/.test(pana || '')) return error(res, 'Pana must be a 3-digit number.', 400);

      const game = await GameModel.findById(gameId);
      if (!game) return error(res, 'Game not found.', 404);

      const result = await SpecialResult.findOneAndUpdate(
        { marketType, gameId, date: date || getTodayDate(), session },
        {
          marketType,
          gameId,
          gameModel,
          date: date || getTodayDate(),
          session,
          pana,
          digit: panaToDigit(pana),
          declaredBy: req.userId,
        },
        { upsert: true, new: true, runValidators: true }
      );

      return success(res, `${marketType} result declared.`, result);
    } catch (err) {
      next(err);
    }
  };

  const resultHistory = async (req, res, next) => {
    try {
      const { page = 1, limit = 20, gameId, from, to } = req.query;
      const query = { marketType };
      if (gameId) query.gameId = gameId;
      if (from || to) {
        query.date = {};
        if (from) query.date.$gte = from;
        if (to) query.date.$lte = to;
      }

      const skip = (page - 1) * limit;
      const [items, total] = await Promise.all([
        SpecialResult.find(query).populate('gameId', 'name timeSlot openTime closeTime').sort({ date: -1, createdAt: -1 }).skip(skip).limit(parseInt(limit)),
        SpecialResult.countDocuments(query),
      ]);

      return success(res, 'Result history fetched.', items, 200, paginate(total, page, limit));
    } catch (err) {
      next(err);
    }
  };

  const bids = async (req, res, next) => {
    try {
      const { page = 1, limit = 20, gameId, from, to, status, userId } = req.query;
      const query = {};
      if (gameId) query.gameId = gameId;
      if (status) query.status = status;
      if (userId) query.userId = userId;
      if (from || to) {
        query.betDate = {};
        if (from) query.betDate.$gte = from;
        if (to) query.betDate.$lte = to;
      }
      const skip = (page - 1) * limit;
      const [items, total] = await Promise.all([
        Bet.find(query).populate('userId', 'name phone').sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
        Bet.countDocuments(query),
      ]);
      return success(res, `${marketType} bids fetched.`, items, 200, paginate(total, page, limit));
    } catch (err) {
      next(err);
    }
  };

  const winBidReport = async (req, res, next) => {
    try {
      const { from, to } = req.query;
      const match = {};
      if (from || to) {
        match.betDate = {};
        if (from) match.betDate.$gte = from;
        if (to) match.betDate.$lte = to;
      }
      const report = await Bet.aggregate([
        { $match: match },
        { $group: { _id: '$gameId', totalBidAmount: { $sum: '$amount' }, winAmount: { $sum: '$winAmount' }, totalBids: { $sum: 1 } } },
        { $project: { totalBidAmount: 1, winAmount: 1, totalBids: 1, profitLoss: { $subtract: ['$totalBidAmount', '$winAmount'] } } },
        { $sort: { totalBidAmount: -1 } },
      ]);
      return success(res, `${marketType} win/bid report fetched.`, report);
    } catch (err) {
      next(err);
    }
  };

  return { listGames, createGame, updateGame, deleteGame, getRates, updateRates, declareResult, resultHistory, bids, winBidReport };
};

module.exports = { createSpecialMarketController };
