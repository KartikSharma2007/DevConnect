import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

const errorOf = (error) =>
  error.response?.data || { message: error.message || 'Network error - is the server running?' };

// Async thunks
export const fetchAllSettings = createAsyncThunk(
  'settings/fetchAllSettings',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/auth/me/settings/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// Security feature thunks
export const fetchLoginActivity = createAsyncThunk(
  'settings/fetchLoginActivity',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/auth/me/security/login-activity/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const fetchUserSessions = createAsyncThunk(
  'settings/fetchUserSessions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/auth/me/security/sessions/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const revokeSession = createAsyncThunk(
  'settings/revokeSession',
  async (sessionId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete(`/auth/me/security/sessions/${sessionId}/`);
      return { sessionId, ...response.data };
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const revokeAllSessions = createAsyncThunk(
  'settings/revokeAllSessions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete('/auth/me/security/sessions/revoke-all/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const logoutAllDevices = createAsyncThunk(
  'settings/logoutAllDevices',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post('/auth/me/security/logout-all/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const setupTwoFactor = createAsyncThunk(
  'settings/setupTwoFactor',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post('/auth/me/security/2fa/setup/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const verifyTwoFactor = createAsyncThunk(
  'settings/verifyTwoFactor',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post('/auth/me/security/2fa/verify/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const disableTwoFactor = createAsyncThunk(
  'settings/disableTwoFactor',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post('/auth/me/security/2fa/disable/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const getTwoFactorStatus = createAsyncThunk(
  'settings/getTwoFactorStatus',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/auth/me/security/2fa/status/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const fetchConnectedApplications = createAsyncThunk(
  'settings/fetchConnectedApplications',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/auth/me/security/applications/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const revokeConnectedApplication = createAsyncThunk(
  'settings/revokeConnectedApplication',
  async (appId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete(`/auth/me/security/applications/${appId}/`);
      return { appId, ...response.data };
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// Blocked Users thunks
export const fetchBlockedUsers = createAsyncThunk(
  'settings/fetchBlockedUsers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get('/users/me/profile/blocked/');
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const blockUser = createAsyncThunk(
  'settings/blockUser',
  async (userId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post('/users/me/profile/blocked/', { blocked_user_id: userId });
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const unblockUser = createAsyncThunk(
  'settings/unblockUser',
  async (userId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete(`/users/me/profile/blocked/${userId}/`);
      return { userId, ...response.data };
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateAccountSettings = createAsyncThunk(
  'settings/updateAccountSettings',
  async (data, { rejectWithValue }) => {
    try {
      const isFormData = data instanceof FormData;
      if (isFormData) {
        console.log('[settingsSlice] updateAccountSettings with FormData');
        for (let pair of data.entries()) {
          console.log('[settingsSlice] FormData entry:', pair[0], pair[1] instanceof File ? `File(${pair[1].name}, ${pair[1].size} bytes)` : pair[1]);
        }
      } else {
        console.log('[settingsSlice] updateAccountSettings with JSON:', data);
      }
      const response = await axiosInstance.patch('/auth/me/settings/account/', data, {
        headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
      });
      console.log('[settingsSlice] updateAccountSettings response:', response.data);
      return response.data;
    } catch (error) {
      console.error('[settingsSlice] updateAccountSettings error:', error);
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateProfileSettings = createAsyncThunk(
  'settings/updateProfileSettings',
  async (data, { rejectWithValue }) => {
    try {
      const isFormData = data instanceof FormData;
      const response = await axiosInstance.patch('/auth/me/settings/profile/', data, {
        headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateSecuritySettings = createAsyncThunk(
  'settings/updateSecuritySettings',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch('/auth/me/settings/security/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateNotificationSettings = createAsyncThunk(
  'settings/updateNotificationSettings',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch('/auth/me/settings/notifications/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateAppearanceSettings = createAsyncThunk(
  'settings/updateAppearanceSettings',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch('/auth/me/settings/appearance/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateDeveloperSettings = createAsyncThunk(
  'settings/updateDeveloperSettings',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch('/auth/me/settings/developer/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateHelpSettings = createAsyncThunk(
  'settings/updateHelpSettings',
  async (data, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch('/auth/me/settings/help-support/', data);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

const settingsSlice = createSlice({
  name: 'settings',
  initialState: {
    account: null,
    profile: null,
    security: null,
    notifications: null,
    appearance: null,
    developer: null,
    help: null,
    // Security features
    loginActivity: [],
    userSessions: [],
    twoFactorSetup: null,
    twoFactorStatus: null,
    connectedApplications: [],
    blockedUsers: [],
    loading: false,
    error: null,
    success: false,
    // Individual loading states
    loginActivityLoading: false,
    sessionsLoading: false,
    twoFactorLoading: false,
    applicationsLoading: false,
    blockedUsersLoading: false,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSuccess: (state) => {
      state.success = false;
    },
    setAccountSettings: (state, action) => {
      state.account = action.payload;
    },
    setProfileSettings: (state, action) => {
      state.profile = action.payload;
    },
    setSecuritySettings: (state, action) => {
      state.security = action.payload;
    },
    setNotificationSettings: (state, action) => {
      state.notifications = action.payload;
    },
    setAppearanceSettings: (state, action) => {
      state.appearance = action.payload;
    },
    setDeveloperSettings: (state, action) => {
      state.developer = action.payload;
    },
    setHelpSettings: (state, action) => {
      state.help = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchAllSettings
      .addCase(fetchAllSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.account = action.payload.account;
        state.profile = action.payload.profile;
        state.security = action.payload.security;
        state.notifications = action.payload.notifications;
        state.appearance = action.payload.appearance;
        state.developer = action.payload.developer;
        state.help = action.payload.help_support;
      })
      .addCase(fetchAllSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // updateAccountSettings
      .addCase(updateAccountSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateAccountSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.account = action.payload;
      })
      .addCase(updateAccountSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateProfileSettings
      .addCase(updateProfileSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateProfileSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.profile = action.payload;
      })
      .addCase(updateProfileSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateSecuritySettings
      .addCase(updateSecuritySettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateSecuritySettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.security = action.payload;
      })
      .addCase(updateSecuritySettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateNotificationSettings
      .addCase(updateNotificationSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateNotificationSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.notifications = action.payload;
      })
      .addCase(updateNotificationSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateAppearanceSettings
      .addCase(updateAppearanceSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateAppearanceSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.appearance = action.payload;
      })
      .addCase(updateAppearanceSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateDeveloperSettings
      .addCase(updateDeveloperSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateDeveloperSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.developer = action.payload;
      })
      .addCase(updateDeveloperSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateHelpSettings
      .addCase(updateHelpSettings.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateHelpSettings.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.help = action.payload;
      })
      .addCase(updateHelpSettings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // fetchLoginActivity
      .addCase(fetchLoginActivity.pending, (state) => {
        state.loginActivityLoading = true;
        state.error = null;
      })
      .addCase(fetchLoginActivity.fulfilled, (state, action) => {
        state.loginActivityLoading = false;
        state.loginActivity = action.payload.results || action.payload;
      })
      .addCase(fetchLoginActivity.rejected, (state, action) => {
        state.loginActivityLoading = false;
        state.error = action.payload;
      })
      // fetchUserSessions
      .addCase(fetchUserSessions.pending, (state) => {
        state.sessionsLoading = true;
        state.error = null;
      })
      .addCase(fetchUserSessions.fulfilled, (state, action) => {
        state.sessionsLoading = false;
        state.userSessions = action.payload;
      })
      .addCase(fetchUserSessions.rejected, (state, action) => {
        state.sessionsLoading = false;
        state.error = action.payload;
      })
      // revokeSession
      .addCase(revokeSession.fulfilled, (state, action) => {
        state.userSessions = state.userSessions.filter(s => s.id !== action.payload.sessionId);
      })
      // revokeAllSessions
      .addCase(revokeAllSessions.fulfilled, (state) => {
        state.userSessions = state.userSessions.filter(s => s.is_current);
      })
      // logoutAllDevices
      .addCase(logoutAllDevices.fulfilled, (state) => {
        state.userSessions = [];
      })
      // setupTwoFactor
      .addCase(setupTwoFactor.pending, (state) => {
        state.twoFactorLoading = true;
        state.error = null;
      })
      .addCase(setupTwoFactor.fulfilled, (state, action) => {
        state.twoFactorLoading = false;
        state.twoFactorSetup = action.payload;
      })
      .addCase(setupTwoFactor.rejected, (state, action) => {
        state.twoFactorLoading = false;
        state.error = action.payload;
      })
      // verifyTwoFactor
      .addCase(verifyTwoFactor.pending, (state) => {
        state.twoFactorLoading = true;
        state.error = null;
      })
      .addCase(verifyTwoFactor.fulfilled, (state, action) => {
        state.twoFactorLoading = false;
        state.twoFactorSetup = null;
        state.security = { ...state.security, two_factor_enabled: true };
        state.twoFactorStatus = { enabled: true, method: 'totp', backup_codes_remaining: action.payload.backup_codes?.length || 0 };
      })
      .addCase(verifyTwoFactor.rejected, (state, action) => {
        state.twoFactorLoading = false;
        state.error = action.payload;
      })
      // disableTwoFactor
      .addCase(disableTwoFactor.pending, (state) => {
        state.twoFactorLoading = true;
        state.error = null;
      })
      .addCase(disableTwoFactor.fulfilled, (state, action) => {
        state.twoFactorLoading = false;
        state.security = { ...state.security, two_factor_enabled: false };
        state.twoFactorStatus = { enabled: false, method: null, backup_codes_remaining: 0 };
      })
      .addCase(disableTwoFactor.rejected, (state, action) => {
        state.twoFactorLoading = false;
        state.error = action.payload;
      })
      // getTwoFactorStatus
      .addCase(getTwoFactorStatus.fulfilled, (state, action) => {
        state.twoFactorStatus = action.payload;
        state.security = { ...state.security, two_factor_enabled: action.payload.enabled };
      })
      // fetchConnectedApplications
      .addCase(fetchConnectedApplications.pending, (state) => {
        state.applicationsLoading = true;
        state.error = null;
      })
      .addCase(fetchConnectedApplications.fulfilled, (state, action) => {
        state.applicationsLoading = false;
        state.connectedApplications = action.payload;
      })
      .addCase(fetchConnectedApplications.rejected, (state, action) => {
        state.applicationsLoading = false;
        state.error = action.payload;
      })
      // revokeConnectedApplication
      .addCase(revokeConnectedApplication.fulfilled, (state, action) => {
        state.connectedApplications = state.connectedApplications.filter(a => a.id !== action.payload.appId);
      })
      // fetchBlockedUsers
      .addCase(fetchBlockedUsers.pending, (state) => {
        state.blockedUsersLoading = true;
        state.error = null;
      })
      .addCase(fetchBlockedUsers.fulfilled, (state, action) => {
        state.blockedUsersLoading = false;
        state.blockedUsers = action.payload;
      })
      .addCase(fetchBlockedUsers.rejected, (state, action) => {
        state.blockedUsersLoading = false;
        state.error = action.payload;
      })
      // blockUser
      .addCase(blockUser.fulfilled, (state, action) => {
        state.blockedUsers.push(action.payload);
      })
      // unblockUser
      .addCase(unblockUser.fulfilled, (state, action) => {
        state.blockedUsers = state.blockedUsers.filter(u => u.blocked_user.id !== action.payload.userId);
      });
  },
});

export const {
  clearError,
  clearSuccess,
  setAccountSettings,
  setProfileSettings,
  setSecuritySettings,
  setNotificationSettings,
  setAppearanceSettings,
  setDeveloperSettings,
  setHelpSettings,
} = settingsSlice.actions;

export default settingsSlice.reducer;