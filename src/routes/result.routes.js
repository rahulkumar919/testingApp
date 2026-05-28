'use strict';

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/result.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

router.get('/', authMiddleware, ctrl.getResults);

module.exports = router;
