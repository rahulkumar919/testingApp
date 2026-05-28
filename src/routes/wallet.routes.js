'use strict';

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/wallet.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');

router.use(authMiddleware);

router.get('/balance', ctrl.getBalance);
router.get('/transactions', ctrl.getTransactions);

router.post('/deposit-request',
  upload.single('screenshot'),
  [body('amount').isNumeric().isFloat({ min: 1 }).withMessage('Amount must be positive')],
  ctrl.depositRequest
);

router.post('/withdraw-request', [
  body('amount').isNumeric().isFloat({ min: 1 }).withMessage('Amount must be positive'),
  body('bankAccountId').isMongoId().withMessage('Invalid bank account ID'),
], ctrl.withdrawRequest);

router.get('/bank-accounts', ctrl.getBankAccounts);

router.post('/bank-accounts', [
  body('bankName').trim().notEmpty().withMessage('Bank name is required'),
  body('accountNumber').trim().notEmpty().withMessage('Account number is required'),
  body('ifscCode').trim().notEmpty().matches(/^[A-Z]{4}0[A-Z0-9]{6}$/).withMessage('Invalid IFSC code'),
  body('accountHolderName').trim().notEmpty().withMessage('Account holder name is required'),
], ctrl.addBankAccount);

router.delete('/bank-accounts/:id', ctrl.deleteBankAccount);

module.exports = router;
