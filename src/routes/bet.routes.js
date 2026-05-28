'use strict';

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/bet.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

router.use(authMiddleware);

router.post('/place', [
  body('gameId').isMongoId().withMessage('Invalid game ID'),
  body('gameType').notEmpty().withMessage('Game type is required'),
  body('session').isIn(['open', 'close']).withMessage('Session must be open or close'),
  body('bets').isArray({ min: 1 }).withMessage('At least one bet is required'),
  body('bets.*.number').notEmpty().withMessage('Bet number is required'),
  body('bets.*.amount').isNumeric().isFloat({ min: 1 }).withMessage('Bet amount must be positive'),
], ctrl.placeBets);

router.get('/my-bets', ctrl.getMyBets);
router.get('/bid-history', ctrl.getBidHistory);
router.get('/game-results', ctrl.getGameResults);

module.exports = router;
