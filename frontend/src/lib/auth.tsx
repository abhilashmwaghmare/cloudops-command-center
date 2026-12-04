import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from './api-client';
import { getRealtimeSocket, resetRealtimeSocket } from './socket';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  role: string;
}

export interface NotificationItem {
  id: string;
  category: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SUCCESS';
  title: string;
  message: string;
  source_service: string;
  link_path?: string;
  is_read: boolean;
  created_at: string;
}

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info' | 'warning';
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  wsConnected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  toast: ToastState | null;
  notify: (message: string, tone?: ToastState['tone']) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('cloudops_access_token'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem('cloudops_user');
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const [wsConnected, setWsConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!localStorage.getItem('cloudops_access_token')) return;
    try {
      const list = await apiRequest<NotificationItem[]>('/notifications');
      setNotifications(Array.isArray(list) ? list : []);
    } catch {
      // ignore if token expired
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('cloudops_access_token');
    localStorage.removeItem('cloudops_user');
    setToken(null);
    setUser(null);
    setNotifications([]);
    setWsConnected(false);
    resetRealtimeSocket();
    notify('Signed out cleanly', 'info');
  }, [notify]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<AuthUser>('/auth/me')
      .then((me) => {
        setUser(me);
        localStorage.setItem('cloudops_user', JSON.stringify(me));
      })
      .catch(() => {
        localStorage.removeItem('cloudops_access_token');
        localStorage.removeItem('cloudops_user');
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    refreshNotifications();

    const sock = getRealtimeSocket(token);
    const onConnect = () => setWsConnected(true);
    const onDisconnect = () => setWsConnected(false);
    const onNotif = (payload: NotificationItem) => {
      if (!payload) return;
      setNotifications((prev) => [payload, ...prev.filter((n) => n.id !== payload.id)].slice(0, 40));
      notify(`${payload.title}: ${payload.message}`, payload.severity === 'CRITICAL' ? 'error' : 'info');
    };

    sock.on('connect', onConnect);
    sock.on('disconnect', onDisconnect);
    sock.on('notification:new', onNotif);
    sock.on('notification', onNotif);
    if (sock.connected) setWsConnected(true);

    const poll = window.setInterval(refreshNotifications, 15000);
    return () => {
      window.clearInterval(poll);
      sock.off('connect', onConnect);
      sock.off('disconnect', onDisconnect);
      sock.off('notification:new', onNotif);
      sock.off('notification', onNotif);
    };
  }, [token, user, refreshNotifications, notify]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('cloudops_access_token', res.accessToken);
    localStorage.setItem('cloudops_user', JSON.stringify(res.user));
    setToken(res.accessToken);
    setUser(res.user);
    notify(`Signed in as ${res.user.email} (${res.user.role})`, 'success');
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    localStorage.setItem('cloudops_access_token', res.accessToken);
    localStorage.setItem('cloudops_user', JSON.stringify(res.user));
    setToken(res.accessToken);
    setUser(res.user);
    notify(`Account created! Welcome ${res.user.email}`, 'success');
  };

  const markNotificationRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        wsConnected,
        notifications,
        unreadCount,
        toast,
        notify,
        login,
        register,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
