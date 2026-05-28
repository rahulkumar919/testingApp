'use strict';

const express = require('express');
const ctrl = require('../controllers/blockedDevice.controller');

const router = express.Router();

router.get('/', ctrl.list);
router.post('/', ctrl.block);
router.delete('/:id', ctrl.unblock);

module.exports = router;
