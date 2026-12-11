import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('mp_token'));

  useEffect(() => {
    if (!localStorage.getItem('mp_token')) return;
    api.get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem('mp_token'))
      .finally(() => setLoading(false));
  }, []);

  const storeAuth = (data) => {
    localStorage.setItem('mp_token', data.token);
    setUser(data.user);
    return data.user;
  };
  const login = useCallback(async (email, password) => storeAuth((await api.post('/auth/login', { email, password })).data), []);
  const register = useCallback(async (payload) => storeAuth((await api.post('/auth/register', payload)).data), []);
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* token is discarded either way */ }
    localStorage.removeItem('mp_token');
    setUser(null);
  }, []);

  const can = (...roles) => !!user && roles.includes(user.role);
  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser, can }}>
      {children}
    </AuthContext.Provider>
  );
}
