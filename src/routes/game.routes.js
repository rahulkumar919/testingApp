'use strict';

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/game.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

router.get('/', ctrl.getAllGames);
router.get('/rates', ctrl.getGameRates);
router.get('/:gameId/chart', ctrl.getGameChart);
router.get('/:gameId', ctrl.getGameById);

module.exports = router;
