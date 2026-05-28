'use strict';

const Chat = require('../models/Chat');
const { success, error } = require('../utils/responseHelper');
const { getIO } = require('../socket');

const getOrCreateChat = async (userId) => Chat.findOneAndUpdate(
  { userId },
  { $setOnInsert: { userId, messages: [], unreadCount: 0 } },
  { upsert: true, new: true }
);

const adminThreads = async (req, res, next) => {
  try {
    const threads = await Chat.find().populate('userId', 'name phone').sort({ lastMessageAt: -1 });
    return success(res, 'Chat threads fetched.', threads);
  } catch (err) { next(err); }
};

const adminMessages = async (req, res, next) => {
  try {
    const chat = await getOrCreateChat(req.params.userId);
    return success(res, 'Chat messages fetched.', chat);
  } catch (err) { next(err); }
};

const adminReply = async (req, res, next) => {
  try {
    if (!req.body.message) return error(res, 'Message is required.', 400);
    const chat = await getOrCreateChat(req.params.userId);
    const msg = { sender: 'admin', message: req.body.message, timestamp: new Date(), isRead: false };
    chat.messages.push(msg);
    chat.lastMessage = req.body.message;
    chat.lastMessageAt = msg.timestamp;
    await chat.save();
    try { getIO().to(`user_${req.params.userId}`).emit('new_message', msg); } catch (_) {}
    return success(res, 'Reply sent.', chat);
  } catch (err) { next(err); }
};

const markRead = async (req, res, next) => {
  try {
    const chat = await getOrCreateChat(req.params.userId);
    chat.messages.forEach((msg) => {
      if (msg.sender === 'user') msg.isRead = true;
    });
    chat.unreadCount = 0;
    await chat.save();
    return success(res, 'Chat marked read.');
  } catch (err) { next(err); }
};

const unreadCount = async (req, res, next) => {
  try {
    const rows = await Chat.aggregate([{ $group: { _id: null, total: { $sum: '$unreadCount' } } }]);
    return success(res, 'Unread count fetched.', { count: rows[0]?.total || 0 });
  } catch (err) { next(err); }
};

const userMessages = async (req, res, next) => {
  try {
    const chat = await getOrCreateChat(req.userId);
    return success(res, 'Chat messages fetched.', chat);
  } catch (err) { next(err); }
};

const userSend = async (req, res, next) => {
  try {
    if (!req.body.message) return error(res, 'Message is required.', 400);
    const chat = await getOrCreateChat(req.userId);
    const msg = { sender: 'user', message: req.body.message, timestamp: new Date(), isRead: false };
    chat.messages.push(msg);
    chat.lastMessage = req.body.message;
    chat.lastMessageAt = msg.timestamp;
    chat.unreadCount += 1;
    await chat.save();
    try { getIO().emit('new_message', { ...msg, userId: req.userId }); } catch (_) {}
    return success(res, 'Message sent.', chat);
  } catch (err) { next(err); }
};

module.exports = { adminThreads, adminMessages, adminReply, markRead, unreadCount, userMessages, userSend };
