'use strict';

const Game = require('../models/Game');
const Result = require('../models/Result');
const AppSettings = require('../models/AppSettings');
const { success, error, getTodayDate, formatDate } = require('../utils/responseHelper');
const { DEFAULT_GAME_RATES } = require('../constants');

// GET /api/games
const getAllGames = async (req, res, next) => {
  try {
    const today = getTodayDate();
    const dayName = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][new Date().getDay()];

    const games = await Game.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });

    // Attach today's results
    const results = await Result.find({
      gameId: { $in: games.map((g) => g._id) },
      date: today,
    });

    const resultMap = {};
    results.forEach((r) => { resultMap[r.gameId.toString()] = r; });

    const gamesWithResults = games.map((game) => {
      const result = resultMap[game._id.toString()];
      const runsToday = game.days.includes(dayName);
      return {
        ...game.toObject(),
        todayResult: result || null,
        runsToday,
        isOpen: game.isOpenSessionActive && runsToday,
        isCloseOpen: game.isCloseSessionActive && runsToday,
      };
    });

    return success(res, 'Games fetched successfully.', gamesWithResults);
  } catch (err) {
    next(err);
  }
};

// GET /api/games/rates
const getGameRates = async (req, res, next) => {
  try {
    const rates = await AppSettings.getValue('gameRates', DEFAULT_GAME_RATES);
    return success(res, 'Game rates fetched.', rates);
  } catch (err) {
    next(err);
  }
};

// GET /api/games/:gameId
const getGameById = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) return error(res, 'Game not found.', 404);

    const today = getTodayDate();
    const todayResult = await Result.findOne({ gameId: game._id, date: today });

    return success(res, 'Game fetched.', { ...game.toObject(), todayResult });
  } catch (err) {
    next(err);
  }
};

// GET /api/games/:gameId/chart
const getGameChart = async (req, res, next) => {
  try {
    const { gameId } = req.params;
    const { days = 30 } = req.query;

    const game = await Game.findById(gameId);
    if (!game) return error(res, 'Game not found.', 404);

    const results = await Result.find({ gameId })
      .sort({ date: -1 })
      .limit(parseInt(days));

    return success(res, 'Chart data fetched.', {
      game: { id: game._id, name: game.name },
      results,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAllGames, getGameRates, getGameById, getGameChart };
