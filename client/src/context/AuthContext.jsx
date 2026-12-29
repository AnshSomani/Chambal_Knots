import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { bootstrapSessionOnce } from '../api/axios.js';
import { authApi } from '../api/services.js';
import { clearAccessToken, onAuthFailure, setAccessToken } from '../api/tokenStore.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    let active = true;

    bootstrapSessionOnce()
      .then((session) => {
        if (!active) return;
        if (session?.user) {
          setUser(session.user);
        } else {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsBootstrapping(false);
      });

    const unsubscribe = onAuthFailure(() => {
      setUser(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await authApi.login({ email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, phone, password }) => {
    const payload = { name, email, password };
    if (phone && phone.trim()) payload.phone = phone.trim();
    const data = await authApi.register(payload);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      isBootstrapping,
      login,
      register,
      logout,
    }),
    [user, isBootstrapping, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
