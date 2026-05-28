'use strict';

const AutoNotification = require('../models/AutoNotification');
const { success } = require('../utils/responseHelper');

const defaults = [
  'registration',
  'first_deposit',
  'result_declared',
  'winning',
  'low_balance',
];

const list = async (req, res, next) => {
  try {
    await Promise.all(defaults.map((trigger) => AutoNotification.findOneAndUpdate(
      { trigger },
      { $setOnInsert: { trigger, title: trigger.replace(/_/g, ' '), message: '' } },
      { upsert: true }
    )));
    const rules = await AutoNotification.find().sort({ trigger: 1 });
    return success(res, 'Auto notification rules fetched.', rules);
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const rule = await AutoNotification.findOneAndUpdate(
      { trigger: req.params.trigger },
      { trigger: req.params.trigger, ...req.body },
      { upsert: true, new: true, runValidators: true }
    );
    return success(res, 'Auto notification rule updated.', rule);
  } catch (err) { next(err); }
};

module.exports = { list, update };
