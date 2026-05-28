'use strict';

const CuttingGroup = require('../models/CuttingGroup');
const OCCutting = require('../models/OCCutting');
const { success, error } = require('../utils/responseHelper');

const getGroups = async (req, res, next) => {
  try {
    const groups = await CuttingGroup.find().populate('markets', 'name').populate('cuttings').sort({ name: 1 });
    return success(res, 'Cutting groups fetched.', groups);
  } catch (err) { next(err); }
};

const createGroup = async (req, res, next) => {
  try {
    const group = await CuttingGroup.create(req.body);
    return success(res, 'Cutting group created.', group, 201);
  } catch (err) { next(err); }
};

const updateGroup = async (req, res, next) => {
  try {
    const group = await CuttingGroup.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!group) return error(res, 'Cutting group not found.', 404);
    return success(res, 'Cutting group updated.', group);
  } catch (err) { next(err); }
};

const deleteGroup = async (req, res, next) => {
  try {
    const group = await CuttingGroup.findByIdAndDelete(req.params.id);
    if (!group) return error(res, 'Cutting group not found.', 404);
    return success(res, 'Cutting group deleted.');
  } catch (err) { next(err); }
};

const getCuttings = async (req, res, next) => {
  try {
    const cuttings = await OCCutting.find().populate('marketId', 'name openTime closeTime').sort({ groupName: 1, gameType: 1 });
    return success(res, 'Cuttings fetched.', cuttings);
  } catch (err) { next(err); }
};

const createCutting = async (req, res, next) => {
  try {
    const cutting = await OCCutting.create(req.body);
    return success(res, 'Cutting rule created.', cutting, 201);
  } catch (err) { next(err); }
};

const updateCutting = async (req, res, next) => {
  try {
    const cutting = await OCCutting.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!cutting) return error(res, 'Cutting rule not found.', 404);
    return success(res, 'Cutting rule updated.', cutting);
  } catch (err) { next(err); }
};

const deleteCutting = async (req, res, next) => {
  try {
    const cutting = await OCCutting.findByIdAndDelete(req.params.id);
    if (!cutting) return error(res, 'Cutting rule not found.', 404);
    return success(res, 'Cutting rule deleted.');
  } catch (err) { next(err); }
};

module.exports = { getGroups, createGroup, updateGroup, deleteGroup, getCuttings, createCutting, updateCutting, deleteCutting };
