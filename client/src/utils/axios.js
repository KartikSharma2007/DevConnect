import axios from 'axios';
import { loginPath } from './redirect';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const axiosInstance = axios.create({
  baseURL: API_URL,
});

// Public auth endpoints must never receive a (possibly stale) Authorization header,
// otherwise DRF rejects the request with {"detail": "Invalid token."}
const PUBLIC_AUTH_PATHS = [
  '/contact/',
  '/auth/google/login/',
  '/auth/login/',
  '/auth/register/',
  '/auth/verify-email/resend/',
  '/auth/password_reset',
];

// Request interceptor to add the token to every request
axiosInstance.interceptors.request.use(
  (config) => {
    const url = config.url || '';
    if (PUBLIC_AUTH_PATHS.some((p) => url.includes(p))) {
      delete config.headers.Authorization;
      return config;
    }
    // Check both localStorage (remember me) and sessionStorage (session only)
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token && token.trim()) {
      config.headers.Authorization = `Token ${token.trim()}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// An expired or revoked token: forget it and ask the user to sign in again
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const sent = error.config?.headers?.Authorization;
    const current = localStorage.getItem('token') || sessionStorage.getItem('token');
    // Ignore failures of an older token that has already been replaced or removed
    if (error.response?.status === 401 && sent && current && sent === `Token ${current.trim()}`) {
      localStorage.removeItem('token');
      sessionStorage.removeItem('token');
      // A full reload also clears the signed-in data held in memory
      window.location.assign(loginPath(window.location));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;