const mongoose = require('mongoose');
const { GAME_TYPES, SESSIONS, BET_STATUS } = require('../constants');

const betSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    gameType: {
      type: String,
      enum: GAME_TYPES,
      required: true,
    },
    session: {
      type: String,
      enum: Object.values(SESSIONS),
      required: true,
    },
    number: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1, // in paise
    },
    status: {
      type: String,
      enum: Object.values(BET_STATUS),
      default: BET_STATUS.PENDING,
      index: true,
    },
    winAmount: {
      type: Number,
      default: 0, // in paise
    },
    resultDeclaredAt: {
      type: Date,
      default: null,
    },
    betDate: {
      type: String, // YYYY-MM-DD for easy querying
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

betSchema.index({ userId: 1, betDate: -1 });
betSchema.index({ gameId: 1, betDate: 1, status: 1 });
betSchema.index({ userId: 1, gameId: 1, betDate: 1 });

module.exports = mongoose.model('Bet', betSchema);
