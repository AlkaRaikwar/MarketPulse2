const { Server } = require('socket.io');
const User = require('../models/User');
const { verifyToken } = require('../utils/token');

let io = null;

exports.initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true },
  });

  // Authenticate every socket connection with the JWT
  io.use(async (socket, next) => {
    try {
      const decoded = verifyToken(socket.handshake.auth?.token);
      const user = await User.findById(decoded.id);
      if (!user || !user.isActive) return next(new Error('Unauthorized'));
      socket.userId = user._id.toString();
      next();
    } catch (e) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
  });
  return io;
};

exports.emitToUser = (userId, event, payload) => {
  if (io) io.to(`user:${userId}`).emit(event, payload);
};
