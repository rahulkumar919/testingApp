'use strict';

const express = require('express');
const ctrl = require('../controllers/depositBonus.controller');

const router = express.Router();

router.get('/', ctrl.get);
router.post('/', ctrl.save);

module.exports = router;
