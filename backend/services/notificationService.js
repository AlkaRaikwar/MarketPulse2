const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser } = require('./socket');

// Create a stored notification + push it in real-time via Socket.IO
const notifyUser = async (userId, { type = 'info', message, link }) => {
  if (!userId) return null;
  const n = await Notification.create({ user: userId, type, message, link });
  emitToUser(userId.toString(), 'notification', n);
  return n;
};

const notifyUsers = async (userIds, payload, excludeId) => {
  const unique = [...new Set(userIds.filter(Boolean).map(String))].filter((id) => id !== String(excludeId));
  return Promise.all(unique.map((id) => notifyUser(id, payload)));
};

const notifyRoles = async (roles, payload, excludeId) => {
  const users = await User.find({ role: { $in: roles }, isActive: true }).select('_id');
  return notifyUsers(users.map((u) => u._id), payload, excludeId);
};

module.exports = { notifyUser, notifyUsers, notifyRoles };
