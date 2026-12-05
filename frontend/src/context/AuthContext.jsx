import { createContext, useCallback, useEffect, useState } from 'react';
import { authService } from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sq_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('sq_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('sq_token')));

  const persistAuth = useCallback((newToken, newUser) => {
    localStorage.setItem('sq_token', newToken);
    localStorage.setItem('sq_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('sq_token');
    localStorage.removeItem('sq_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('sq_token')) {
      setLoading(false);
      return null;
    }
    try {
      const res = await authService.getMe();
      const freshUser = res.data.user;
      localStorage.setItem('sq_user', JSON.stringify(freshUser));
      setUser(freshUser);
      return freshUser;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    persistAuth(res.data.token, res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    persistAuth(res.data.token, res.data.user);
    return res.data.user;
  };

  const googleLogin = async (payload) => {
    const res = await authService.googleAuth(payload);
    persistAuth(res.data.token, res.data.user);
    return { user: res.data.user, isNewUser: res.data.isNewUser };
  };

  const updateUserState = (updatedUser) => {
    localStorage.setItem('sq_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        googleLogin,
        logout,
        refreshProfile,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
