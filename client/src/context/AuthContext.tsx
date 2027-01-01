import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';
import { isStaticHosting } from '../data/staticFallback';
import { User, BusinessDetails } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    accountType: 'customer' | 'wholesale';
    businessDetails?: BusinessDetails;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAdmin: boolean;
  isApprovedWholesale: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));

  const refreshUser = useCallback(async () => {
    const current = getStoredToken();
    if (!current || isStaticHosting()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ success: boolean; user: User }>('/auth/me');
      setUser(data.user);
      setToken(current);
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ success: boolean; token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password } as unknown as BodyInit,
    });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    accountType: 'customer' | 'wholesale';
    businessDetails?: BusinessDetails;
  }) => {
    const data = await apiRequest<{ success: boolean; token: string; user: User }>(
      '/auth/register',
      {
        method: 'POST',
        body: payload as unknown as BodyInit,
      }
    );
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  };

  const isAdmin = user?.role === 'admin';
  const isApprovedWholesale =
    isAdmin || (user?.role === 'wholesale' && user?.wholesaleStatus === 'approved');

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, logout, refreshUser, isAdmin, isApprovedWholesale }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
