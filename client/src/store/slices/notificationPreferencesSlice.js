import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const fetchNotificationPreferences = createAsyncThunk(
  'notificationPreferences/fetchNotificationPreferences',
  async (_, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/users/me/notification-preferences/`);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const updateNotificationPreferences = createAsyncThunk(
  'notificationPreferences/updateNotificationPreferences',
  async (preferencesData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.patch(`/users/me/notification-preferences/`, preferencesData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const notificationPreferencesSlice = createSlice({
  name: 'notificationPreferences',
  initialState: {
    preferences: null,
    loading: false,
    error: null,
    success: false,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSuccess: (state) => {
      state.success = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchNotificationPreferences
      .addCase(fetchNotificationPreferences.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotificationPreferences.fulfilled, (state, action) => {
        state.loading = false;
        state.preferences = action.payload;
      })
      .addCase(fetchNotificationPreferences.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // updateNotificationPreferences
      .addCase(updateNotificationPreferences.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateNotificationPreferences.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.preferences = action.payload;
      })
      .addCase(updateNotificationPreferences.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      });
  },
});

export const { clearError, clearSuccess } = notificationPreferencesSlice.actions;

export default notificationPreferencesSlice.reducer;