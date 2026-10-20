import React, { createContext, useContext, useState, useEffect } from 'react';
import * as storage from '../storage';
import { api, setAuthToken } from '../api';

export interface User {
  user_id: string;
  user_type: 'customer' | 'client' | 'provider' | 'admin' | string;
  full_name?: string;
  phone_number?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, userId: string, userType: string, phone_number?: string, full_name?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    restoreSession();
  }, []);

  const restoreSession = async () => {
    try {
      const storedToken = await storage.getItem(TOKEN_KEY);
      const storedUserJson = await storage.getItem(USER_KEY);

      if (storedToken && storedUserJson) {
        const parsedUser: User = JSON.parse(storedUserJson);
        setAuthToken(storedToken);
        setToken(storedToken);
        setUser(parsedUser);

        // Verify token with backend /me route and refresh profile fields
        try {
          const res = await api.get<{
            message: string;
            user: {
              user_id: string;
              user_type: string;
              full_name?: string;
              phone_number?: string;
            };
          }>('/me');
          if (res?.user) {
            const updatedUser: User = {
              ...parsedUser,
              user_id: res.user.user_id,
              user_type: res.user.user_type,
              full_name: res.user.full_name || parsedUser.full_name || '',
              phone_number: res.user.phone_number || parsedUser.phone_number || '',
            };
            setUser(updatedUser);
            await storage.setItem(USER_KEY, JSON.stringify(updatedUser));
          }
        } catch (err: any) {
          if (err?.status === 401 || err?.status === 403) {
            await logout();
          }
        }
      }
    } catch (e) {
      console.warn('Error restoring auth session:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (
    accessToken: string,
    userId: string,
    userType: string,
    phone_number?: string,
    full_name?: string
  ) => {
    const userData: User = {
      user_id: userId,
      user_type: userType,
      phone_number: phone_number || '',
      full_name: full_name || '',
    };

    setAuthToken(accessToken);
    setToken(accessToken);
    setUser(userData);

    await storage.setItem(TOKEN_KEY, accessToken);
    await storage.setItem(USER_KEY, JSON.stringify(userData));
  };

  const logout = async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    try {
      await storage.deleteItem(TOKEN_KEY);
      await storage.deleteItem(USER_KEY);
    } catch (e) {
      console.warn('Error deleting auth items from storage:', e);
    }
  };

  const updateUser = (userData: Partial<User>) => {
    if (!user) return;
    const updated = { ...user, ...userData };
    setUser(updated);
    storage.setItem(USER_KEY, JSON.stringify(updated)).catch(err => {
      console.warn('Failed to update user in storage', err);
    });
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, updateUser }}>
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
