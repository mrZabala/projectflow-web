import React, { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { AccessLevel, AccountType } from '../constants/enums';

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  account_type: AccountType;
  company_id: string | null;
  access_level: AccessLevel;
  must_change_password: boolean;
  max_companies?: number;
  max_projects_per_company?: number;
  max_employees?: number;
  permissions: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, company_slug?: string) => Promise<AuthUser>;
  adminLogin: (email: string, password: string, remember_me?: boolean) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('pf_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/api/auth/me')
      .then((res) => setUser(res.data))
      .catch(() => localStorage.removeItem('pf_access_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string, company_slug?: string) {
    const { data } = await api.post('/api/auth/login', {
      email,
      password,
      company_slug: company_slug?.trim() || null,
    });
    localStorage.setItem('pf_access_token', data.accessToken);
    setUser(data.user);
    return data.user as AuthUser;
  }

  async function adminLogin(email: string, password: string, remember_me = true) {
    const { data } = await api.post('/api/auth/admin/login', {
      email,
      password,
      remember_me,
    });
    localStorage.setItem('pf_access_token', data.accessToken);
    setUser(data.user);
    return data.user as AuthUser;
  }

  async function logout() {
    await api.post('/api/auth/logout').catch(() => {});
    localStorage.removeItem('pf_access_token');
    localStorage.removeItem('pf_active_company_id');
    queryClient.clear();
    setUser(null);
  }

  async function refreshUser() {
    const { data } = await api.get('/api/auth/me');
    setUser(data);
  }

  function hasPermission(permission: string) {
    return !!user?.permissions?.includes(permission);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, adminLogin, logout, refreshUser, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
