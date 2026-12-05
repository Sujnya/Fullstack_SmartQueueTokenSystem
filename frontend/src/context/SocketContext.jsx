import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';
import { ToastContext } from './ToastContext';

export const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export const SocketProvider = ({ children }) => {
  const { token, user } = useContext(AuthContext);
  const { toast } = useContext(ToastContext);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    const instance = io(SOCKET_URL, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
    });

    instance.on('connect', () => {
      setConnected(true);
    });

    instance.on('disconnect', () => {
      setConnected(false);
    });

    instance.on('notification:new', (notification) => {
      setUnreadNotifications((c) => c + 1);
      if (notification?.type === 'called' || notification?.type === 'recalled') {
        toast.success(notification.message, notification.title);
      } else if (notification?.type === 'approaching') {
        toast.warning(notification.message, notification.title);
      } else {
        toast.info(notification.message, notification.title);
      }
    });

    setSocket(instance);

    return () => {
      instance.disconnect();
    };
  }, [token, user?._id]);

  const joinServiceRoom = (serviceId) => {
    if (socket && serviceId) {
      socket.emit('join:service', serviceId);
    }
  };

  const leaveServiceRoom = (serviceId) => {
    if (socket && serviceId) {
      socket.emit('leave:service', serviceId);
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        unreadNotifications,
        setUnreadNotifications,
        joinServiceRoom,
        leaveServiceRoom,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
