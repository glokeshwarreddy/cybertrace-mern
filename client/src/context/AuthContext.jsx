import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setCsrfToken } from '../services/api.js';
import { ROLES } from '../utils/constants.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    try {
      const { data } = await authApi.me();
      setUser(data.data.user);
      if (data.data.csrfToken) {
        setCsrfToken(data.data.csrfToken);
      }
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setCsrfToken(null);
    };
    window.addEventListener('cybertrace:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cybertrace:unauthorized', handleUnauthorized);
  }, []);

  const login = async (credentials) => {
    const { data } = await authApi.login(credentials);
    setUser(data.data.user);
    setCsrfToken(data.data.csrfToken);
    return data.data.user;
  };

  const register = async (payload) => {
    const { data } = await authApi.register(payload);
    setUser(data.data.user);
    setCsrfToken(data.data.csrfToken);
    return data.data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setCsrfToken(null);
    }
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === ROLES.ADMIN,
    login,
    register,
    logout,
    refreshUser: loadCurrentUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
