'use strict';

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/admin.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { adminMiddleware } = require('../middlewares/admin.middleware');
const { body: bodyValidator } = require('express-validator');

// All admin routes require auth + admin role
router.use(authMiddleware, adminMiddleware);

router.use('/dashboard', require('./admin.dashboard.routes'));
router.use('/starline', require('./admin.starline.routes'));
router.use('/jackpot', require('./admin.jackpot.routes'));
router.use('/cutting', require('./admin.cutting.routes'));
router.use('/reports', require('./admin.reports.routes'));
router.use('/subadmins', require('./admin.subadmins.routes'));
router.use('/app-update', require('./admin.appUpdate.routes'));
router.use('/deposit-bonus', require('./admin.depositBonus.routes'));
router.use('/wallet', require('./admin.wallet.routes'));
router.use('/settings', require('./admin.settings.routes'));
router.use('/chat', require('./admin.chat.routes'));
router.use('/auto-notifications', require('./admin.autoNotifications.routes'));
router.use('/blocked-devices', require('./admin.blockedDevices.routes'));

// ── Users ──
router.get('/users', ctrl.getUsers);
router.post('/users/create', [
  body('name').optional().trim(),
  body('phone').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit Indian phone number'),
  body('password').isLength({ min: 4, max: 6 }).isNumeric().withMessage('Password/MPIN must be 4-6 digits'),
  body('walletBalance').optional().isNumeric(),
], ctrl.createUser);
router.get('/users/:id', ctrl.getUserById);
router.put('/users/:id/block', ctrl.blockUser);
router.put('/users/:id/balance', [
  body('amount').isNumeric().isFloat({ min: 0.01 }),
  body('type').isIn(['credit', 'debit']),
], ctrl.adjustBalance);

// ── Games ──
router.get('/games', ctrl.adminGetGames);
router.post('/games', [
  body('name').trim().notEmpty(),
  body('openTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  body('closeTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
], ctrl.createGame);
router.put('/games/:id', ctrl.updateGame);
router.delete('/games/:id', ctrl.deleteGame);
router.put('/games/:id/toggle', ctrl.toggleGame);

// ── Results ──
const resultCtrl = require('../controllers/result.controller');
router.post('/results/declare', [
  body('gameId').isMongoId(),
  body('session').isIn(['open', 'close']),
  body('pana').matches(/^\d{3}$/).withMessage('Pana must be 3 digits'),
], resultCtrl.declareResult);
router.get('/results', resultCtrl.getResults);

// ── Transactions ──
router.get('/transactions', ctrl.adminGetTransactions);
router.put('/transactions/:id/approve', ctrl.approveTransaction);
router.put('/transactions/:id/reject', [
  body('note').optional().trim(),
], ctrl.rejectTransaction);

// ── Reports ──
router.get('/reports/daily', ctrl.dailyReport);
router.get('/reports/game-wise', ctrl.gameWiseReport);
router.get('/reports/user-wise', ctrl.userWiseReport);

// ── Settings ──
router.get('/settings', ctrl.getSettings);
router.put('/settings', [
  body('key').notEmpty(),
], ctrl.updateSettings);

// ── Notifications ──
router.post('/notifications/broadcast', [
  body('title').notEmpty(),
  body('message').notEmpty(),
], ctrl.broadcastNotification);

module.exports = router;
