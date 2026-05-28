const mongoose = require('mongoose');

const depositBonusSchema = new mongoose.Schema(
  {
    bonusType: { type: String, enum: ['first', 'every'], default: 'first' },
    bonusPercent: { type: Number, default: 0, min: 0 },
    fixedAmount: { type: Number, default: 0, min: 0 },
    minDeposit: { type: Number, default: 0, min: 0 },
    maxBonus: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DepositBonus', depositBonusSchema);
