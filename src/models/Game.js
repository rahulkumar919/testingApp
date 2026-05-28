const mongoose = require('mongoose');
const { WEEKDAYS } = require('../constants');

const gameSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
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
    openResult: {
      type: String,
      default: null,
    },
    closeResult: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isOpenSessionActive: {
      type: Boolean,
      default: false,
    },
    isCloseSessionActive: {
      type: Boolean,
      default: false,
    },
    days: {
      type: [String],
      enum: WEEKDAYS,
      default: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
    },
    chartUrl: {
      type: String,
      default: null,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

gameSchema.index({ isActive: 1 });
gameSchema.index({ name: 1 });

module.exports = mongoose.model('Game', gameSchema);
