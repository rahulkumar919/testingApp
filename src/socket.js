'use strict';

const jwt = require('jsonwebtoken');
const User = require('./models/User');

let io;

const initSocket = (server) => {
  const { Server } = require('socket.io');
  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3001,http://localhost:3002')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;

      if (!token) {
        // Allow unauthenticated connections for public events
        socket.userId = null;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('_id name phone role isBlocked');

      if (!user || user.isBlocked) {
        return next(new Error('Authentication failed'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (err) {
      // Allow connection but without auth
      socket.userId = null;
      next();
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id} | User: ${socket.userId || 'anonymous'}`);

    // Auto-join user room if authenticated
    if (socket.userId) {
      socket.join(`user_${socket.userId}`);
      console.log(`👤 User ${socket.userId} joined their room`);
    }

    // Client → Server: join with token
    socket.on('join', async ({ userId, token }) => {
      try {
        if (!token) return;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('_id isBlocked');

        if (user && !user.isBlocked) {
          socket.userId = user._id.toString();
          socket.join(`user_${socket.userId}`);
          socket.emit('joined', { success: true, userId: socket.userId });
          console.log(`✅ User ${socket.userId} authenticated via join event`);
        }
      } catch (err) {
        socket.emit('joined', { success: false, message: 'Authentication failed' });
      }
    });

    // Client → Server: join game room
    socket.on('join_game', ({ gameId }) => {
      if (gameId) {
        socket.join(`game_${gameId}`);
        console.log(`🎮 Socket ${socket.id} joined game room: game_${gameId}`);
      }
    });

    // Client → Server: leave game room
    socket.on('leave_game', ({ gameId }) => {
      if (gameId) {
        socket.leave(`game_${gameId}`);
      }
    });

    socket.on('disconnect', (reason) => {
      console.log(`🔌 Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });

    socket.on('error', (err) => {
      console.error(`Socket error: ${err.message}`);
    });
  });

  console.log('✅ Socket.io initialized');
  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized. Call initSocket first.');
  }
  return io;
};

// Helper: emit to specific user
const emitToUser = (userId, event, data) => {
  try {
    getIO().to(`user_${userId}`).emit(event, data);
  } catch (err) {
    console.error(`Failed to emit to user ${userId}:`, err.message);
  }
};

// Helper: emit to game room
const emitToGame = (gameId, event, data) => {
  try {
    getIO().to(`game_${gameId}`).emit(event, data);
  } catch (err) {
    console.error(`Failed to emit to game ${gameId}:`, err.message);
  }
};

// Helper: broadcast to all
const broadcast = (event, data) => {
  try {
    getIO().emit(event, data);
  } catch (err) {
    console.error(`Failed to broadcast:`, err.message);
  }
};

module.exports = { initSocket, getIO, emitToUser, emitToGame, broadcast };
