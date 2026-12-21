import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Base URL for API - we'll use environment variable or default
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

// Async thunks for auth actions
export const register = createAsyncThunk(
  'auth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`${API_URL}/auth/register/`, userData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const { remember_me, ...loginData } = credentials;
      // A challenge means this is the second (2FA code) step
      const path = loginData.challenge ? 'auth/login/2fa/' : 'auth/login/';
      const response = await axiosInstance.post(`${API_URL}/${path}`, loginData);
      return { ...response.data, remember_me };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const forgotPassword = createAsyncThunk(
  'auth/forgotPassword',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`${API_URL}/auth/password_reset/`, userData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const resetPassword = createAsyncThunk(
  'auth/resetPassword',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`${API_URL}/auth/password_reset_confirm/`, userData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const googleLogin = createAsyncThunk(
  'auth/googleLogin',
  async (credentials, { rejectWithValue }) => {
    try {
      const { credential, remember_me = true } = typeof credentials === 'string'
        ? { credential: credentials }
        : credentials;
      const response = await axiosInstance.post(`${API_URL}/auth/google/login/`, { credential });
      return { ...response.data, remember_me };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const setupSocialPassword = createAsyncThunk(
  'auth/setupSocialPassword',
  async (passwordData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`${API_URL}/auth/me/password/setup/`, passwordData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const logout = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`${API_URL}/auth/logout/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const getMe = createAsyncThunk(
  'auth/getMe',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`${API_URL}/auth/me/`);
      return response.data;
    } catch (error) {
      // Only clear token on authentication errors (401/403), not on other errors
      if (error.response && error.response.status >= 400 && error.response.status < 500) {
        // Client error - might be auth issue
        if (error.response.status === 401 || error.response.status === 403) {
          return rejectWithValue({
            message: error.response.data?.message || error.message || 'Authentication failed',
            authError: true
          });
        }
      }
      // For server errors or network issues, don't clear auth state - just report the error
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchUserByUsername = createAsyncThunk(
  'auth/fetchUserByUsername',
  async (username, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`${API_URL}/auth/users/${username}/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: (localStorage.getItem('token') || sessionStorage.getItem('token'))?.trim() || null,
    isLoading: false,
    isAuthenticated: !!(localStorage.getItem('token') || sessionStorage.getItem('token'))?.trim(),
    error: null,
    success: false,
    message: null,
    otherUser: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSuccess: (state) => {
      state.success = false;
    },
    setToken: (state, action) => {
      if (action.payload) {
        const trimmedToken = action.payload.trim();
        state.token = trimmedToken;
        localStorage.setItem('token', trimmedToken);
        state.isAuthenticated = !!trimmedToken;
      } else {
        state.token = null;
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
        state.isAuthenticated = false;
      }
    },
    removeToken: (state) => {
      state.token = null;
      state.isAuthenticated = false;
      localStorage.removeItem('token');
      sessionStorage.removeItem('token');
    },
    clearAuth: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      localStorage.removeItem('token');
      sessionStorage.removeItem('token');
    },
  },
  extraReducers: (builder) => {
    builder
      // Register
      .addCase(register.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
        state.message = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = true;
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.message = action.payload.message || 'Check your email to verify your account.';
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
      })
      .addCase(register.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      })
      // Login
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = !action.payload.require_2fa;
        if (action.payload.user) {
          state.user = action.payload.user;
        }
        if (action.payload.token) {
          const trimmedToken = action.payload.token.trim();
          state.token = trimmedToken;
          // Use localStorage if remember_me is true, otherwise sessionStorage
          if (action.payload.remember_me) {
            localStorage.setItem('token', trimmedToken);
            sessionStorage.removeItem('token'); // Clear sessionStorage if switching from false to true
          } else {
            sessionStorage.setItem('token', trimmedToken);
            localStorage.removeItem('token'); // Clear localStorage if switching from true to false
          }
        }
        state.isAuthenticated = !!state.token;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
      })
      // Get Me
      .addCase(getMe.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getMe.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(getMe.rejected, (state, action) => {
        state.isLoading = false;
        // Only clear auth state if this was an authentication error (401/403)
        if (action.payload && action.payload.authError) {
          // Stale/invalid token: clear it from BOTH storages so refresh doesn't loop
          state.user = null;
          state.token = null;
          state.isAuthenticated = false;
          localStorage.removeItem('token');
          sessionStorage.removeItem('token');
        } else {
          // For other errors (network, server issues), keep auth state but show error
          state.error = action.payload.message || 'Failed to fetch profile';
        }
      })
      // Fetch User by Username
      .addCase(fetchUserByUsername.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchUserByUsername.fulfilled, (state, action) => {
        state.isLoading = false;
        state.otherUser = action.payload;
      })
      .addCase(fetchUserByUsername.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      // Forgot Password
      .addCase(forgotPassword.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(forgotPassword.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = true;
        state.message = action.payload.message || 'Check your email for reset instructions';
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      })
      // Reset Password
      .addCase(resetPassword.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(resetPassword.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = true;
        state.message = action.payload.message || 'Password has been reset successfully';
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      })
      // Google Login
      .addCase(googleLogin.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(googleLogin.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = !action.payload.require_2fa;
        // Optionally set user and token if returned
        if (action.payload.user) {
          state.user = action.payload.user;
        }
        if (action.payload.token) {
          const trimmedToken = action.payload.token.trim();
          state.token = trimmedToken;
          if (action.payload.remember_me ?? true) {
            localStorage.setItem('token', trimmedToken);
            sessionStorage.removeItem('token');
          } else {
            sessionStorage.setItem('token', trimmedToken);
            localStorage.removeItem('token');
          }
        }
        state.isAuthenticated = !!state.token;
      })
      .addCase(googleLogin.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      })
      // Setup Social Password
      .addCase(setupSocialPassword.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(setupSocialPassword.fulfilled, (state) => {
        state.isLoading = false;
        state.success = true;
        // Update user with new password setup status
        if (state.user) {
          state.user.needs_password_setup = false;
          state.user.has_usable_password = true;
        }
      })
      .addCase(setupSocialPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || action.error.message;
        state.success = false;
      });
  },  
});

export const { clearError, clearSuccess, setToken, removeToken, clearAuth } = authSlice.actions;

export default authSlice.reducer;