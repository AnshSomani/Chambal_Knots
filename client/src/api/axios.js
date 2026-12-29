import axios from 'axios';
import {
  clearAccessToken,
  emitAuthFailure,
  getAccessToken,
  setAccessToken,
} from './tokenStore.js';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Separate bare client used solely for refresh calls so interceptors never recurse
const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let inFlightRefreshPromise = null;
let bootstrapSessionPromise = null;

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

function shouldSkipRefresh(url = '') {
  return SKIP_REFRESH_PATHS.some((path) => url.includes(path));
}

/**
 * Module-level single-flight refresh.
 * Guarantees concurrent 401s (and React 18 StrictMode double-mounts) only ever trigger
 * ONE POST /api/auth/refresh request, preventing refresh-token reuse revocation.
 */
export function refreshAccessToken() {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = refreshClient
      .post('/auth/refresh')
      .then((response) => {
        const { accessToken: nextToken, user } = response.data;
        setAccessToken(nextToken);
        return { accessToken: nextToken, user };
      })
      .finally(() => {
        inFlightRefreshPromise = null;
      });
  }
  return inFlightRefreshPromise;
}

/**
 * StrictMode-safe initial session restore.
 * Caches the boot promise for the lifetime of the page load so even if StrictMode
 * re-invokes AuthContext's mount effect after a fast localhost response, refresh fires once.
 */
export function bootstrapSessionOnce() {
  if (!bootstrapSessionPromise) {
    bootstrapSessionPromise = refreshAccessToken().catch(() => {
      clearAccessToken();
      return null;
    });
  }
  return bootstrapSessionPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { accessToken: newToken } = await refreshAccessToken();
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      emitAuthFailure();
      return Promise.reject(refreshError);
    }
  },
);

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const apiError = error?.response?.data?.error;
  if (apiError?.message) {
    if (apiError.details && typeof apiError.details === 'object') {
      const firstFieldErr = Object.values(apiError.details).flat()[0];
      if (typeof firstFieldErr === 'string') return firstFieldErr;
    }
    return apiError.message;
  }
  if (error?.message === 'Network Error') {
    return 'Unable to reach the server. Please check your connection.';
  }
  return fallback;
}
