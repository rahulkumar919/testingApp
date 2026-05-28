'use strict';

const BlockedDevice = require('../models/BlockedDevice');

const getRequestDeviceId = (req) => req.body?.deviceId || req.headers['x-device-id'] || req.query?.deviceId;

const isDeviceBlocked = async (req) => {
  const deviceId = getRequestDeviceId(req);
  if (!deviceId) return false;
  return Boolean(await BlockedDevice.exists({ deviceId }));
};

module.exports = { getRequestDeviceId, isDeviceBlocked };
