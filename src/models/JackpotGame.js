const mongoose = require('mongoose');
const { DEFAULT_GAME_RATES } = require('../constants');

const jackpotGameSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    openTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format HH:MM'],
    },
    closeTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format HH:MM'],
    },
    isActive: { type: Boolean, default: true },
    gameRates: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...DEFAULT_GAME_RATES }) },
  },
  { timestamps: true }
);

jackpotGameSchema.index({ isActive: 1 });
jackpotGameSchema.index({ openTime: 1, closeTime: 1 });

module.exports = mongoose.model('JackpotGame', jackpotGameSchema);
