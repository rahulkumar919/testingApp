'use strict';

const express = require('express');
const ctrl = require('../controllers/chat.controller');

const router = express.Router();

router.get('/unread-count', ctrl.unreadCount);
router.get('/', ctrl.adminThreads);
router.get('/:userId', ctrl.adminMessages);
router.post('/:userId/reply', ctrl.adminReply);
router.put('/:userId/read', ctrl.markRead);

module.exports = router;
