'use strict';

const DepositBonus = require('../models/DepositBonus');
const { success } = require('../utils/responseHelper');

const get = async (req, res, next) => {
  try {
    const bonus = await DepositBonus.findOne().sort({ updatedAt: -1 });
    return success(res, 'Deposit bonus settings fetched.', bonus);
  } catch (err) { next(err); }
};

const save = async (req, res, next) => {
  try {
    const existing = await DepositBonus.findOne().sort({ updatedAt: -1 });
    const bonus = existing
      ? await DepositBonus.findByIdAndUpdate(existing._id, req.body, { new: true, runValidators: true })
      : await DepositBonus.create(req.body);
    return success(res, 'Deposit bonus settings saved.', bonus);
  } catch (err) { next(err); }
};

module.exports = { get, save };
