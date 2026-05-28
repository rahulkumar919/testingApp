'use strict';

const DepositBonus = require('../models/DepositBonus');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { TRANSACTION_TYPES, TRANSACTION_STATUS } = require('../constants');

const applyDepositBonus = async ({ userId, depositAmount, approvedBy, session }) => {
  const settings = await DepositBonus.findOne({ isActive: true }).sort({ updatedAt: -1 }).session(session);
  if (!settings) return null;
  if (depositAmount < settings.minDeposit) return null;

  if (settings.bonusType === 'first') {
    const previousApprovedDeposits = await Transaction.countDocuments({
      userId,
      type: TRANSACTION_TYPES.DEPOSIT,
      status: TRANSACTION_STATUS.APPROVED,
      approvedAt: { $ne: null },
    }).session(session);
    if (previousApprovedDeposits > 1) return null;
  }

  const percentBonus = Math.floor((depositAmount * settings.bonusPercent) / 100);
  let bonusAmount = percentBonus + settings.fixedAmount;
  if (settings.maxBonus > 0) bonusAmount = Math.min(bonusAmount, settings.maxBonus);
  if (bonusAmount <= 0) return null;

  const userBefore = await User.findById(userId).session(session);
  await User.findByIdAndUpdate(userId, { $inc: { walletBalance: bonusAmount } }, { session });
  const userAfter = await User.findById(userId).session(session);

  return Transaction.create([{
    userId,
    type: TRANSACTION_TYPES.BONUS,
    amount: bonusAmount,
    status: TRANSACTION_STATUS.APPROVED,
    approvedBy,
    approvedAt: new Date(),
    description: `Deposit bonus (${settings.bonusType})`,
    balanceBefore: userBefore.walletBalance,
    balanceAfter: userAfter.walletBalance,
  }], { session }).then((rows) => rows[0]);
};

module.exports = { applyDepositBonus };
