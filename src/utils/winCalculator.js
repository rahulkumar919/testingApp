'use strict';

const mongoose = require('mongoose');
const Bet = require('../models/Bet');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const OCCutting = require('../models/OCCutting');
const { BET_STATUS, TRANSACTION_TYPES, TRANSACTION_STATUS } = require('../constants');
const { getRateForGameType, isSinglePana, isDoublePana, isTriplePana, isOdd, isEven } = require('./gameLogic');
const { formatDate } = require('./responseHelper');

/**
 * Check if a bet wins based on game type and result
 */
const checkBetWin = (bet, result) => {
  const { gameType, session, number } = bet;
  const { openDigit, closeDigit, openResult, closeResult, jodiResult } = result;

  switch (gameType) {
    case 'single_digit':
    case 'single_digit_bulk':
    case 'red_bracket':
      if (session === 'open') return number === openDigit;
      if (session === 'close') return number === closeDigit;
      return number === openDigit || number === closeDigit;

    case 'jodi':
    case 'jodi_bulk':
    case 'jodi_bulk_2':
      return number === jodiResult;

    case 'single_pana':
    case 'single_pana_bulk':
      if (!isSinglePana(number)) return false;
      if (session === 'open') return number === openResult;
      if (session === 'close') return number === closeResult;
      return number === openResult || number === closeResult;

    case 'double_pana':
    case 'double_pana_bulk':
      if (!isDoublePana(number)) return false;
      if (session === 'open') return number === openResult;
      if (session === 'close') return number === closeResult;
      return number === openResult || number === closeResult;

    case 'triple_pana':
      if (!isTriplePana(number)) return false;
      if (session === 'open') return number === openResult;
      if (session === 'close') return number === closeResult;
      return number === openResult || number === closeResult;

    case 'sp_dp_tp':
    case 'choice_pana':
    case 'panel_group':
      if (session === 'open') return number === openResult;
      if (session === 'close') return number === closeResult;
      return number === openResult || number === closeResult;

    case 'half_sangam_a': {
      // Format: openDigit-closePana
      const [betDigit, betClosePana] = number.split('-');
      return betDigit === openDigit && betClosePana === closeResult;
    }

    case 'half_sangam_b': {
      // Format: openPana-closeDigit
      const [betOpenPana, betDigit] = number.split('-');
      return betOpenPana === openResult && betDigit === closeDigit;
    }

    case 'full_sangam':
    case 'sangam_family': {
      // Format: openPana-closePana
      const [betOpenPana, betClosePana] = number.split('-');
      return betOpenPana === openResult && betClosePana === closeResult;
    }

    case 'sp_motor': {
      // Single pana motor: wins if pana matches open OR close
      return number === openResult || number === closeResult;
    }

    case 'dp_motor': {
      // Double pana motor: wins if pana matches open OR close
      return number === openResult || number === closeResult;
    }

    case 'odd_even': {
      const digit = session === 'open' ? openDigit : closeDigit;
      if (!digit) return false;
      if (number.toLowerCase() === 'odd') return isOdd(digit);
      if (number.toLowerCase() === 'even') return isEven(digit);
      return false;
    }

    case 'group_jodi': {
      // Group jodi: first digit matches
      return jodiResult && number === jodiResult[0];
    }

    case 'digit_based_jodi': {
      // Digit based jodi: matches jodi
      return number === jodiResult;
    }

    case 'two_digit_panel': {
      // Two digit panel: matches jodi
      return number === jodiResult;
    }

    default:
      return false;
  }
};

/**
 * Main win calculator function
 * @param {string} gameId
 * @param {object} result - { openResult, openDigit, closeResult, closeDigit, jodiResult, date }
 * @param {string} session - 'open' | 'close' | 'both'
 * @returns {{ totalWinners, totalPayout, processedBets }}
 */
const calculateWinners = async (gameId, result, session = 'both') => {
  const session_mongoose = await mongoose.startSession();
  session_mongoose.startTransaction();

  let totalWinners = 0;
  let totalPayout = 0;
  let totalCutting = 0;
  let processedBets = 0;

  try {
    const betDate = result.date || formatDate(new Date());

    // Build query for pending bets
    const query = {
      gameId,
      betDate,
      status: BET_STATUS.PENDING,
    };

    if (session !== 'both') {
      query.session = session;
    }

    const bets = await Bet.find(query).session(session_mongoose);
    processedBets = bets.length;

    const winnerUpdates = [];
    const loserIds = [];
    const winningTransactions = [];
    const notifications = [];
    const userBalanceUpdates = {};

    for (const bet of bets) {
      const isWinner = checkBetWin(bet, result);

      if (isWinner) {
        const rate = await getRateForGameType(bet.gameType);
        const rawWinAmount = bet.amount * rate;
        const cuttingRule = await OCCutting.findOne({
          marketId: gameId,
          gameType: bet.gameType,
        }).session(session_mongoose);
        const cuttingPercent = bet.session === 'open'
          ? (cuttingRule?.openCutting || 0)
          : (cuttingRule?.closeCutting || 0);
        const cuttingAmount = Math.floor((rawWinAmount * cuttingPercent) / 100);
        const winAmount = rawWinAmount - cuttingAmount;
        totalCutting += cuttingAmount;

        winnerUpdates.push({
          id: bet._id,
          winAmount,
          userId: bet.userId.toString(),
        });

        // Accumulate balance per user
        const uid = bet.userId.toString();
        userBalanceUpdates[uid] = (userBalanceUpdates[uid] || 0) + winAmount;

        totalWinners++;
        totalPayout += winAmount;

        winningTransactions.push({
          userId: bet.userId,
          type: TRANSACTION_TYPES.WINNING,
          amount: winAmount,
          status: TRANSACTION_STATUS.APPROVED,
          betId: bet._id,
          description: `Won on ${bet.gameType} - ${bet.number}${cuttingPercent ? ` (${cuttingPercent}% cutting applied)` : ''}`,
          approvedAt: new Date(),
        });

        notifications.push({
          userId: bet.userId,
          title: '🎉 You Won!',
          message: `Congratulations! You won ₹${(winAmount / 100).toFixed(2)} on ${bet.gameType}.`,
          type: 'winning',
          data: { betId: bet._id, winAmount, gameId },
        });
      } else {
        loserIds.push(bet._id);
      }
    }

    // Bulk update winners
    for (const w of winnerUpdates) {
      await Bet.findByIdAndUpdate(
        w.id,
        {
          status: BET_STATUS.WON,
          winAmount: w.winAmount,
          resultDeclaredAt: new Date(),
        },
        { session: session_mongoose }
      );
    }

    // Bulk update losers
    if (loserIds.length > 0) {
      await Bet.updateMany(
        { _id: { $in: loserIds } },
        { status: BET_STATUS.LOST, resultDeclaredAt: new Date() },
        { session: session_mongoose }
      );
    }

    // Credit winners' wallets
    for (const [userId, amount] of Object.entries(userBalanceUpdates)) {
      const user = await User.findByIdAndUpdate(
        userId,
        { $inc: { walletBalance: amount } },
        { session: session_mongoose, new: true }
      );

      // Update balance in transactions
      const txn = winningTransactions.find(
        (t) => t.userId.toString() === userId
      );
      if (txn && user) {
        txn.balanceBefore = user.walletBalance - amount;
        txn.balanceAfter = user.walletBalance;
      }
    }

    // Create winning transactions
    if (winningTransactions.length > 0) {
      await Transaction.insertMany(winningTransactions, { session: session_mongoose });
    }

    // Create notifications
    if (notifications.length > 0) {
      await Notification.insertMany(notifications, { session: session_mongoose });
    }

    await session_mongoose.commitTransaction();

    return {
      totalWinners,
      totalPayout,
      totalCutting,
      totalLosers: loserIds.length,
      processedBets,
      winningTransactions,
      notifications,
    };
  } catch (err) {
    await session_mongoose.abortTransaction();
    throw err;
  } finally {
    session_mongoose.endSession();
  }
};

module.exports = { calculateWinners, checkBetWin };
