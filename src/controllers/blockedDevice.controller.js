'use strict';

const BlockedDevice = require('../models/BlockedDevice');
const { success, error } = require('../utils/responseHelper');

const list = async (req, res, next) => {
  try {
    const devices = await BlockedDevice.find().sort({ createdAt: -1 });
    return success(res, 'Blocked devices fetched.', devices);
  } catch (err) { next(err); }
};

const block = async (req, res, next) => {
  try {
    const { deviceId, reason } = req.body;
    if (!deviceId) return error(res, 'Device ID is required.', 400);
    const device = await BlockedDevice.findOneAndUpdate(
      { deviceId },
      { deviceId, reason: reason || '', blockedBy: req.userId },
      { upsert: true, new: true, runValidators: true }
    );
    return success(res, 'Device blocked.', device, 201);
  } catch (err) { next(err); }
};

const unblock = async (req, res, next) => {
  try {
    const device = await BlockedDevice.findByIdAndDelete(req.params.id);
    if (!device) return error(res, 'Blocked device not found.', 404);
    return success(res, 'Device unblocked.');
  } catch (err) { next(err); }
};

module.exports = { list, block, unblock };
