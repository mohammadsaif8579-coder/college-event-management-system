import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { setUnauthorizedHandler } from '../services/api';
import { TOKEN_STORAGE_KEY } from '../utils/constants';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const toast = useToast();

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(
    (showMessage = true) => {
      clearSession();
      if (showMessage) {
        toast.info('You have been logged out.');
      }
    },
    [clearSession, toast]
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      const hadToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
      clearSession();
      if (hadToken) {
        toast.warning('Your session has expired. Please sign in again.');
      }
    });

    return () => setUnauthorizedHandler(null);
  }, [clearSession, toast]);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      clearSession();
      setLoading(false);
      return null;
    }

    try {
      const response = await authService.getMe();
      const loadedUser = response?.data?.user || null;
      setUser(loadedUser);
      setToken(storedToken);
      return loadedUser;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (token) {
      refreshUser();
    } else {
      setLoading(false);
    }
    // Validate stored token once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await authService.login(credentials);
    const { user: loggedInUser, token: newToken } = response.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await authService.register(payload);
    const { user: newUser, token: newToken } = response.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    return newUser;
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, token, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
