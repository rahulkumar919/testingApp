'use strict';

const express = require('express');
const ctrl = require('../controllers/reports.controller');

const router = express.Router();

router.get('/market-win-bid', ctrl.marketWinBid);
router.get('/starline-win-bid', ctrl.starlineWinBid);
router.get('/jackpot-win-bid', ctrl.jackpotWinBid);
router.get('/profit-loss', ctrl.profitLoss);
router.get('/winner-prediction', ctrl.winnerPrediction);
router.get('/bid-history', ctrl.bidHistory);
router.get('/winning-history', ctrl.winningHistory);
router.get('/customer-sell', ctrl.customerSell);
router.get('/bid-archive', ctrl.bidArchive);
router.get('/deposit-transactions', ctrl.depositTransactions);
router.get('/withdraw-transactions', ctrl.withdrawTransactions);

module.exports = router;
