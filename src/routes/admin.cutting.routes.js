'use strict';

const express = require('express');
const ctrl = require('../controllers/cutting.controller');

const router = express.Router();

router.get('/groups', ctrl.getGroups);
router.post('/groups', ctrl.createGroup);
router.put('/groups/:id', ctrl.updateGroup);
router.delete('/groups/:id', ctrl.deleteGroup);
router.get('/list', ctrl.getCuttings);
router.post('/list', ctrl.createCutting);
router.put('/list/:id', ctrl.updateCutting);
router.delete('/list/:id', ctrl.deleteCutting);

module.exports = router;
