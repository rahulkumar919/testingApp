'use strict';

const express = require('express');
const ctrl = require('../controllers/adminWallet.controller');

const router = express.Router();

router.get('/view', ctrl.view);
router.post('/edit', ctrl.edit);
router.get('/bank-search', ctrl.bankSearch);
router.get('/fund-report', ctrl.fundReport);
router.get('/withdraw-admin-report', ctrl.withdrawAdminReport);
router.get('/withdraw-pg-report', ctrl.withdrawPgReport);
router.get('/transaction-archive', ctrl.transactionArchive);
router.get('/deposit-requests', ctrl.depositRequests);
router.post('/auto-add-points', ctrl.autoAddPoints);

module.exports = router;
