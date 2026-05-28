'use strict';

const bcrypt = require('bcryptjs');
const SubAdmin = require('../models/SubAdmin');
const User = require('../models/User');
const { success, error } = require('../utils/responseHelper');
const { ROLES } = require('../constants');

const list = async (req, res, next) => {
  try {
    const items = await SubAdmin.find().sort({ createdAt: -1 });
    return success(res, 'Sub admins fetched.', items);
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const { name, phone, password, permissions = {} } = req.body;
    if (!password) return error(res, 'Password is required.', 400);
    const passwordHash = await bcrypt.hash(password, 10);
    const subAdmin = await SubAdmin.create({ name, phone, passwordHash, permissions });
    await User.findOneAndUpdate(
      { phone },
      { name, phone, passwordHash, role: ROLES.SUBADMIN, isVerified: true, hasMpin: true, isBlocked: false },
      { upsert: true, new: true, runValidators: true }
    );
    return success(res, 'Sub admin created.', subAdmin, 201);
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const subAdmin = await SubAdmin.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!subAdmin) return error(res, 'Sub admin not found.', 404);
    const updateUser = {};
    if (req.body.name) updateUser.name = req.body.name;
    if (req.body.isActive !== undefined) updateUser.isBlocked = !req.body.isActive;
    if (Object.keys(updateUser).length) await User.findOneAndUpdate({ phone: subAdmin.phone }, updateUser);
    return success(res, 'Sub admin updated.', subAdmin);
  } catch (err) { next(err); }
};

const remove = async (req, res, next) => {
  try {
    const subAdmin = await SubAdmin.findByIdAndDelete(req.params.id);
    if (!subAdmin) return error(res, 'Sub admin not found.', 404);
    await User.findOneAndUpdate({ phone: subAdmin.phone }, { isBlocked: true });
    return success(res, 'Sub admin deleted.');
  } catch (err) { next(err); }
};

const toggle = async (req, res, next) => {
  try {
    const subAdmin = await SubAdmin.findById(req.params.id);
    if (!subAdmin) return error(res, 'Sub admin not found.', 404);
    subAdmin.isActive = !subAdmin.isActive;
    await subAdmin.save();
    await User.findOneAndUpdate({ phone: subAdmin.phone }, { isBlocked: !subAdmin.isActive });
    return success(res, 'Sub admin status updated.', subAdmin);
  } catch (err) { next(err); }
};

module.exports = { list, create, update, remove, toggle };
