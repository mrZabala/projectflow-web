import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const ADMIN_LOGIN_PATH = import.meta.env.VITE_ADMIN_LOGIN_PATH || '/admin/login';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pf_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let isRefreshing = false;
let pendingQueue: {
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}[] = [];

function flushQueue(error: unknown, token: string | null = null) {
  for (const item of pendingQueue) {
    if (error || !token) {
      item.reject(error);
    } else {
      item.resolve(token);
    }
  }
  pendingQueue = [];
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/admin/login') ||
    url.includes('/api/auth/refresh') ||
    url.includes('/api/auth/logout')
  );
}

function redirectToLogin() {
  localStorage.removeItem('pf_access_token');
  localStorage.removeItem('pf_active_company_id');
  const onBackoffice = window.location.pathname.startsWith('/backoffice');
  const target = onBackoffice ? ADMIN_LOGIN_PATH : '/login';
  if (window.location.pathname !== target) {
    window.location.replace(target);
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string }>) => {
    const status = error.response?.status;
    const originalRequest = error.config as RetryableConfig | undefined;

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint(originalRequest.url)) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (newToken: string) => {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post<{ accessToken: string }>(
          `${API_BASE_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const newToken = data.accessToken;
        if (!newToken) throw new Error('No accessToken returned');
        localStorage.setItem('pf_access_token', newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        flushQueue(null, newToken);
        return api(originalRequest);
      } catch (refreshErr) {
        flushQueue(refreshErr, null);
        redirectToLogin();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    if (!error.response) {
      toast.error(
        error.code === 'ECONNABORTED'
          ? 'La solicitud tardó demasiado. Verifica tu conexión.'
          : 'No se pudo conectar con el servidor. Verifica tu conexión.'
      );
      return Promise.reject(error);
    }

    const message = error.response?.data?.message || 'Ocurrió un error inesperado';
    if (status === 403 || (status !== undefined && status >= 400 && status !== 401)) {
      toast.error(message);
    }
    return Promise.reject(error);
  }
);
