const mongoose = require('mongoose');
const { GAME_TYPES } = require('../constants');

const ocCuttingSchema = new mongoose.Schema(
  {
    marketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true, index: true },
    gameType: { type: String, enum: GAME_TYPES, required: true },
    openCutting: { type: Number, default: 0, min: 0, max: 100 },
    closeCutting: { type: Number, default: 0, min: 0, max: 100 },
    groupName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

ocCuttingSchema.index({ marketId: 1, gameType: 1 }, { unique: true });

module.exports = mongoose.model('OCCutting', ocCuttingSchema);
