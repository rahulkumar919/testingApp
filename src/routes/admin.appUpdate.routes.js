'use strict';

const express = require('express');
const ctrl = require('../controllers/appUpdate.controller');

const router = express.Router();

router.get('/', ctrl.current);
router.post('/', ctrl.save);

module.exports = router;
