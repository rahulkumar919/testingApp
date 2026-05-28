'use strict';

const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { success, error, paginate } = require('../utils/responseHelper');

router.use(authMiddleware);

// GET /api/notifications
router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const query = {
      $or: [
        { userId: req.userId },
        { isBroadcast: true },
      ],
    };

    const [notifications, total] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      Notification.countDocuments(query),
    ]);

    const unreadCount = await Notification.countDocuments({
      ...query,
      isRead: false,
    });

    return success(res, 'Notifications fetched.', { notifications, unreadCount }, 200, paginate(total, page, limit));
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', async (req, res, next) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, $or: [{ userId: req.userId }, { isBroadcast: true }] },
      { isRead: true },
      { new: true }
    );
    if (!notif) return error(res, 'Notification not found.', 404);
    return success(res, 'Marked as read.', notif);
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { $or: [{ userId: req.userId }, { isBroadcast: true }] },
      { isRead: true }
    );
    return success(res, 'All notifications marked as read.');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
