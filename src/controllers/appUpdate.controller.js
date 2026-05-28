'use strict';

const AppUpdate = require('../models/AppUpdate');
const { success } = require('../utils/responseHelper');

const compareVersions = (a = '', b = '') => {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
};

const current = async (req, res, next) => {
  try {
    const update = await AppUpdate.findOne().sort({ createdAt: -1 });
    return success(res, 'App update info fetched.', update);
  } catch (err) { next(err); }
};

const save = async (req, res, next) => {
  try {
    const update = await AppUpdate.create(req.body);
    return success(res, 'App update saved.', update, 201);
  } catch (err) { next(err); }
};

const checkUpdate = async (req, res, next) => {
  try {
    const latest = await AppUpdate.findOne().sort({ createdAt: -1 });
    const currentVersion = req.query.version || req.headers['x-app-version'] || '0.0.0';
    const needsUpdate = latest ? compareVersions(latest.version, currentVersion) > 0 : false;
    return success(res, 'Update check complete.', {
      needsUpdate,
      forceUpdate: needsUpdate ? latest.forceUpdate : false,
      apkUrl: needsUpdate ? latest.apkUrl : null,
      message: needsUpdate ? latest.message : '',
      latestVersion: latest?.version || null,
    });
  } catch (err) { next(err); }
};

module.exports = { current, save, checkUpdate };
