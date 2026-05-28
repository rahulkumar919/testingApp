'use strict';

const AppSettings = require('../models/AppSettings');
const { success } = require('../utils/responseHelper');

const getMap = async () => {
  const settings = await AppSettings.find().sort({ key: 1 });
  return settings.reduce((map, item) => {
    map[item.key] = item.value;
    return map;
  }, {});
};

const all = async (req, res, next) => {
  try {
    return success(res, 'Settings fetched.', await getMap());
  } catch (err) { next(err); }
};

const setMany = (keys, message) => async (req, res, next) => {
  try {
    const updates = Object.entries(req.body)
      .filter(([key]) => !keys || keys.includes(key))
      .map(([key, value]) => AppSettings.setValue(key, value, req.userId));
    await Promise.all(updates);
    return success(res, message, await getMap());
  } catch (err) { next(err); }
};

const getList = (key, message) => async (req, res, next) => {
  try {
    return success(res, message, await AppSettings.getValue(key, []));
  } catch (err) { next(err); }
};

const addListItem = (key, message, mapBody = (req) => req.body) => async (req, res, next) => {
  try {
    const list = await AppSettings.getValue(key, []);
    const item = { id: Date.now().toString(), ...mapBody(req) };
    list.push(item);
    await AppSettings.setValue(key, list, req.userId);
    return success(res, message, item, 201);
  } catch (err) { next(err); }
};

const deleteListItem = (key, message) => async (req, res, next) => {
  try {
    const list = await AppSettings.getValue(key, []);
    const nextList = list.filter((item) => item.id !== req.params.id);
    await AppSettings.setValue(key, nextList, req.userId);
    return success(res, message);
  } catch (err) { next(err); }
};

const uploadManualPaymentQr = async (req, res, next) => {
  try {
    const rawPath = req.file?.path || '';
    const qrUrl = rawPath ? `/${rawPath.replace(/\\/g, '/').replace(/^uploads\//, 'uploads/')}` : req.body.qrUrl;
    if (!qrUrl) {
      return success(res, 'No QR image uploaded.', { qrUrl: '' });
    }
    await AppSettings.setValue('manualPaymentQrUrl', qrUrl, req.userId);
    return success(res, 'Manual payment QR uploaded.', { qrUrl });
  } catch (err) { next(err); }
};

module.exports = {
  all,
  updateMain: setMany(null, 'Main settings updated.'),
  updateTimings: setMany(['minWithdraw', 'maxWithdraw', 'minDeposit', 'maxDeposit', 'withdrawStartTime', 'withdrawEndTime', 'depositStartTime', 'depositEndTime'], 'Timing settings updated.'),
  updateContact: setMany(['contactWhatsapp', 'contactTelegram', 'contactEmail'], 'Contact settings updated.'),
  getImageSlider: getList('imageSlider', 'Image slider fetched.'),
  addImageSlider: addListItem('imageSlider', 'Banner image added.', (req) => ({ imageUrl: req.file?.path || req.body.imageUrl, title: req.body.title || '' })),
  deleteImageSlider: deleteListItem('imageSlider', 'Banner image removed.'),
  updatePopup: setMany(['homePopupMessage', 'homePopupActive'], 'Popup message updated.'),
  getVideoList: getList('videoList', 'Video list fetched.'),
  addVideo: addListItem('videoList', 'Video added.'),
  deleteVideo: deleteListItem('videoList', 'Video removed.'),
  manualPayment: setMany(['manualPaymentMode'], 'Manual payment setting updated.'),
  uploadManualPaymentQr,
  autoResult: setMany(['autoResultEnabled', 'autoResultApiUrl', 'autoResultApiKey'], 'Auto result settings updated.'),
  gatewayLimit: setMany(['gatewayDailyLimit', 'gatewayLimits'], 'Gateway limit updated.'),
};
