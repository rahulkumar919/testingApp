const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema(
  {
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    // Open session
    openResult: {
      type: String, // 3-digit pana e.g. "123"
      default: null,
    },
    openDigit: {
      type: String, // single digit 0-9
      default: null,
    },
    // Close session
    closeResult: {
      type: String, // 3-digit pana e.g. "456"
      default: null,
    },
    closeDigit: {
      type: String, // single digit 0-9
      default: null,
    },
    // Jodi = openDigit + closeDigit
    jodiResult: {
      type: String, // 2-digit e.g. "37"
      default: null,
    },
    declaredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    declaredAt: {
      type: Date,
      default: null,
    },
    isOpenDeclared: {
      type: Boolean,
      default: false,
    },
    isCloseDeclared: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

resultSchema.index({ gameId: 1, date: -1 });
// Unique result per game per date
resultSchema.index({ gameId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Result', resultSchema);
