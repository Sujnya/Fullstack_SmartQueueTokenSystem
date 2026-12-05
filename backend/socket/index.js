import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';

let ioInstance = null;

export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((u) => u.trim()),
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      if (token) {
        const decoded = jwt.verify(token, env.jwtSecret);
        const user = await User.findById(decoded.id).select('_id role assignedServiceCenter assignedCounter isActive');
        if (user && user.isActive) {
          socket.user = user;
        }
      }
    } catch {
      // Allow public display / unauthenticated socket connections for live queue tracking
    }
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user._id.toString()}`);
      if (socket.user.role === 'admin') {
        socket.join('admin:global');
      }
      if (socket.user.assignedServiceCenter) {
        socket.join(`center:${socket.user.assignedServiceCenter.toString()}`);
      }
      if (socket.user.assignedCounter) {
        socket.join(`counter:${socket.user.assignedCounter.toString()}`);
      }
    }

    socket.on('join:service', (serviceId) => {
      if (serviceId) {
        socket.join(`service:${serviceId}`);
      }
    });

    socket.on('leave:service', (serviceId) => {
      if (serviceId) {
        socket.leave(`service:${serviceId}`);
      }
    });

    socket.on('join:center', (serviceCenterId) => {
      if (serviceCenterId) {
        socket.join(`center:${serviceCenterId}`);
      }
    });

    socket.on('leave:center', (serviceCenterId) => {
      if (serviceCenterId) {
        socket.leave(`center:${serviceCenterId}`);
      }
    });

    socket.on('join:counter', (counterId) => {
      if (counterId) {
        socket.join(`counter:${counterId}`);
      }
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToService = (serviceId, event, payload) => {
  if (!ioInstance || !serviceId) return;
  ioInstance.to(`service:${serviceId.toString()}`).emit(event, payload);
};

export const emitToCenter = (serviceCenterId, event, payload) => {
  if (!ioInstance || !serviceCenterId) return;
  ioInstance.to(`center:${serviceCenterId.toString()}`).emit(event, payload);
};

export const emitToCounter = (counterId, event, payload) => {
  if (!ioInstance || !counterId) return;
  ioInstance.to(`counter:${counterId.toString()}`).emit(event, payload);
};

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
};

export const emitToAdmin = (event, payload) => {
  if (!ioInstance) return;
  ioInstance.to('admin:global').emit(event, payload);
};
