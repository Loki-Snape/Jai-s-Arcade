import { createContext, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { clearToken, getToken, setToken } from '../utils/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    if (!getToken()) {
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }

    axiosClient
      .get('/api/auth/me')
      .then(({ data }) => {
        if (isMounted) {
          setUser(data.user);
        }
      })
      .catch(() => {
        if (isMounted) {
          clearToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const authenticate = async (endpoint, credentials) => {
    let data;
    try {
      ({ data } = await axiosClient.post(`/api/auth/${endpoint}`, credentials));
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Authentication failed');
    }

    if (!setToken(data.token)) {
      throw new Error('Unable to save authentication token');
    }
    setUser(data.user);
  };

  const login = (identifier, password) => authenticate('login', { identifier, password });
  const register = (username, email, password) =>
    authenticate('register', { username, email, password });

  const logout = () => {
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
