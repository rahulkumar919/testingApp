'use strict';

const express = require('express');
const ctrl = require('../controllers/autoNotification.controller');

const router = express.Router();

router.get('/', ctrl.list);
router.put('/:trigger', ctrl.update);

module.exports = router;
