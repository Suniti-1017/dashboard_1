import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, { refreshSession, setToken, setOnAuthFail } from '../api/client';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setOnAuthFail(() => setUser(null));
    refreshSession().then((d) => setUser(d.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setToken(data.accessToken); setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    setToken(null); setUser(null);
  }, []);

  const applySession = useCallback((data) => { setToken(data.accessToken); setUser(data.user); }, []);

  return <Ctx.Provider value={{ user, loading, login, logout, applySession }}>{children}</Ctx.Provider>;
}
