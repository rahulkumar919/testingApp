'use strict';

const express = require('express');
const ctrl = require('../controllers/chat.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authMiddleware);
router.get('/messages', ctrl.userMessages);
router.post('/send', ctrl.userSend);

module.exports = router;
