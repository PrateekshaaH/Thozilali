import React, { createContext, useContext, useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';

export interface User {
  user_id: string;
  user_type: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (phone_number: string) => Promise<{
    message: string;
    phone_number: string;
    otp_code?: string;
    delivery?: string;
    masked_email?: string;
  }>;
  verifyOtp: (phone_number: string, otp_code: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem('token');
      const storedUserId = localStorage.getItem('user_id');
      const storedUserType = localStorage.getItem('user_type');

      if (storedToken && storedUserId && storedUserType) {
        setToken(storedToken);
        setUser({ user_id: storedUserId, user_type: storedUserType });

        // Verify token with backend
        try {
          const res = await axiosClient.get('/me');
          if (res.data?.user) {
            setUser({
              user_id: res.data.user.user_id,
              user_type: res.data.user.user_type,
            });
          }
        } catch (error) {
          console.error('Token validation failed:', error);
          logout();
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (phone_number: string) => {
    const response = await axiosClient.post('/auth/login', { phone_number });
    return response.data;
  };

  const verifyOtp = async (phone_number: string, otp_code: string) => {
    const response = await axiosClient.post('/auth/verify-otp', {
      phone_number,
      otp_code,
    });

    const { access_token, user_id, user_type } = response.data;

    localStorage.setItem('token', access_token);
    localStorage.setItem('user_id', user_id);
    localStorage.setItem('user_type', user_type);

    setToken(access_token);
    setUser({ user_id, user_type });
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('user_type');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        loading,
        login,
        verifyOtp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
