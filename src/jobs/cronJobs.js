'use strict';

const cron = require('node-cron');
const Game = require('../models/Game');
const Bet = require('../models/Bet');
const Result = require('../models/Result');
const AppSettings = require('../models/AppSettings');
const Notification = require('../models/Notification');
const { BET_STATUS } = require('../constants');
const { getTodayDate } = require('../utils/responseHelper');
const { panaToDigit } = require('../utils/gameLogic');
const { calculateWinners } = require('../utils/winCalculator');
const { broadcast } = require('../socket');

/**
 * Parse HH:MM to { hours, minutes }
 */
const parseTime = (timeStr) => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
};

/**
 * Check if current time matches HH:MM (within 1 minute window)
 */
const isTimeNow = (timeStr) => {
  const now = new Date();
  const { hours, minutes } = parseTime(timeStr);
  return now.getHours() === hours && now.getMinutes() === minutes;
};

/**
 * Cron Job 1: Auto open/close game sessions every minute
 * Runs every minute: * * * * *
 */
const startSessionManager = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const dayName = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][new Date().getDay()];
      const games = await Game.find({ isActive: true, days: dayName });

      for (const game of games) {
        let changed = false;

        // Open session: activate at openTime
        if (isTimeNow(game.openTime) && !game.isOpenSessionActive) {
          game.isOpenSessionActive = true;
          changed = true;
          console.log(`🟢 Opening session for ${game.name} at ${game.openTime}`);

          try {
            broadcast('game_status_changed', {
              gameId: game._id,
              gameName: game.name,
              status: 'open_session_started',
              session: 'open',
            });
          } catch (_) {}
        }

        // Close open session at closeTime
        if (isTimeNow(game.closeTime) && game.isOpenSessionActive) {
          game.isOpenSessionActive = false;
          changed = true;
          console.log(`🔴 Closing open session for ${game.name} at ${game.closeTime}`);
        }

        // Close session: activate at closeTime
        if (isTimeNow(game.closeTime) && !game.isCloseSessionActive) {
          game.isCloseSessionActive = true;
          changed = true;
          console.log(`🟢 Opening close session for ${game.name} at ${game.closeTime}`);

          try {
            broadcast('game_status_changed', {
              gameId: game._id,
              gameName: game.name,
              status: 'close_session_started',
              session: 'close',
            });
          } catch (_) {}
        }

        // Close the close session 2 hours after closeTime
        const closeTime = parseTime(game.closeTime);
        const closeEndHour = (closeTime.hours + 2) % 24;
        const now = new Date();
        if (now.getHours() === closeEndHour && now.getMinutes() === closeTime.minutes && game.isCloseSessionActive) {
          game.isCloseSessionActive = false;
          changed = true;
          console.log(`🔴 Closing close session for ${game.name}`);
        }

        if (changed) {
          await game.save();
        }
      }
    } catch (err) {
      console.error('Session manager cron error:', err.message);
    }
  });

  console.log('⏰ Session manager cron started (every minute)');
};

/**
 * Cron Job 2: Auto mark bets as lost at midnight if result not declared
 * Runs at 23:59 every day
 */
const startBetAutoLoss = () => {
  cron.schedule('59 23 * * *', async () => {
    try {
      const today = getTodayDate();
      console.log(`🔄 Running auto-loss for date: ${today}`);

      // Find games with no result declared today
      const results = await Result.find({ date: today });
      const declaredGameIds = results.map((r) => r.gameId.toString());

      // Mark all pending bets for undeclared games as lost
      const result = await Bet.updateMany(
        {
          betDate: today,
          status: BET_STATUS.PENDING,
          gameId: { $nin: declaredGameIds },
        },
        {
          status: BET_STATUS.LOST,
          resultDeclaredAt: new Date(),
        }
      );

      if (result.modifiedCount > 0) {
        console.log(`✅ Auto-marked ${result.modifiedCount} bets as lost (no result declared)`);
      }

      // Also reset all game sessions for next day
      await Game.updateMany(
        {},
        { isOpenSessionActive: false, isCloseSessionActive: false }
      );

      console.log('✅ Game sessions reset for next day');
    } catch (err) {
      console.error('Auto-loss cron error:', err.message);
    }
  });

  console.log('⏰ Auto-loss cron started (23:59 daily)');
};

/**
 * Cron Job 3: Daily cleanup - reset game results at midnight
 * Runs at 00:01 every day
 */
const startDailyReset = () => {
  cron.schedule('1 0 * * *', async () => {
    try {
      // Reset today's results on game documents (keep in Result collection)
      await Game.updateMany({}, { openResult: null, closeResult: null });
      console.log('✅ Daily game results reset');
    } catch (err) {
      console.error('Daily reset cron error:', err.message);
    }
  });

  console.log('⏰ Daily reset cron started (00:01 daily)');
};

const startAutoResult = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const enabled = await AppSettings.getValue('autoResultEnabled', false);
      const apiUrl = await AppSettings.getValue('autoResultApiUrl', '');
      if (!enabled || !apiUrl) return;

      const today = getTodayDate();
      const games = await Game.find({ isActive: true });
      for (const game of games) {
        if (!isTimeNow(game.closeTime)) continue;

        const existing = await Result.findOne({ gameId: game._id, date: today, isCloseDeclared: true });
        if (existing) continue;

        try {
          const url = new URL(apiUrl);
          url.searchParams.set('game', game.name);
          url.searchParams.set('date', today);
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Auto result API failed: ${response.status}`);
          const payload = await response.json();
          const pana = payload.closeResult || payload.pana || payload.result;
          if (!/^\d{3}$/.test(pana || '')) throw new Error('Auto result API returned invalid pana');

          const digit = panaToDigit(pana);
          let result = await Result.findOne({ gameId: game._id, date: today });
          if (!result) result = new Result({ gameId: game._id, date: today });
          result.closeResult = pana;
          result.closeDigit = digit;
          result.isCloseDeclared = true;
          if (result.openDigit) result.jodiResult = result.openDigit + digit;
          result.declaredAt = new Date();
          await result.save();
          await Game.findByIdAndUpdate(game._id, { closeResult: pana });
          await calculateWinners(game._id, result.toObject(), 'close');
          broadcast('result_declared', { gameId: game._id, gameName: game.name, session: 'close', pana, digit, date: today, auto: true });
        } catch (err) {
          await Notification.create({
            userId: null,
            title: 'Auto Result Failed',
            message: `${game.name}: ${err.message}`,
            type: 'system',
            isBroadcast: false,
          });
          broadcast('admin_alert', { type: 'auto_result_failed', gameId: game._id, gameName: game.name, message: err.message });
        }
      }
    } catch (err) {
      console.error('Auto-result cron error:', err.message);
    }
  });

  console.log('⏰ Auto-result cron started (every minute)');
};

const startAllCronJobs = () => {
  startSessionManager();
  startBetAutoLoss();
  startDailyReset();
  startAutoResult();
  console.log('✅ All cron jobs started');
};

module.exports = { startAllCronJobs };
