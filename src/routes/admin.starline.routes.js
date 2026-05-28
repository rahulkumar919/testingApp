'use strict';

const express = require('express');
const ctrl = require('../controllers/starline.controller');

const router = express.Router();

router.get('/games', ctrl.listGames);
router.post('/games', ctrl.createGame);
router.put('/games/:id', ctrl.updateGame);
router.delete('/games/:id', ctrl.deleteGame);
router.get('/games/:id/rates', ctrl.getRates);
router.put('/games/:id/rates', ctrl.updateRates);
router.post('/result/declare', ctrl.declareResult);
router.get('/result/history', ctrl.resultHistory);
router.get('/bids', ctrl.bids);
router.get('/reports/win-bid', ctrl.winBidReport);

module.exports = router;
