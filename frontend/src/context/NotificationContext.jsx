import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const NotificationContext = createContext({ unread: 0, refresh: () => {}, setUnread: () => {}, lastEvent: 0 });
export const useNotifications = () => useContext(NotificationContext);

// Real-time notifications over Socket.IO (authenticated with the JWT)
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [unread, setUnread] = useState(0);
  const [lastEvent, setLastEvent] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const r = await api.get('/notifications', { params: { limit: 1 } });
      setUnread(r.data.unreadCount);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    refresh();
    const socket = io('/', { auth: { token: localStorage.getItem('mp_token') } });
    socket.on('notification', (n) => {
      setUnread((c) => c + 1);
      setLastEvent(Date.now());
      toast.info(n.message);
    });
    return () => socket.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  return <NotificationContext.Provider value={{ unread, refresh, setUnread, lastEvent }}>{children}</NotificationContext.Provider>;
}
