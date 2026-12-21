import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const fetchNotifications = createAsyncThunk(
  'notification/fetchNotifications',
  async (filters = {}, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/notifications/`, { params: filters });
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const markNotificationAsRead = createAsyncThunk(
  'notification/markAsRead',
  async (notificationId, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.patch(`/notifications/${notificationId}/update/`, { is_read: true });
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const markAllNotificationsAsRead = createAsyncThunk(
  'notification/markAllAsRead',
  async (_arg, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.post(`/notifications/mark-all-as-read/`);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const deleteNotification = createAsyncThunk(
  'notification/delete',
  async (notificationId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/notifications/${notificationId}/delete/`);
      return notificationId;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const notificationSlice = createSlice({
  name: 'notification',
  initialState: {
    notifications: [],
    unreadCount: 0,
    messageUnreadCount: 0,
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
    upsertLocalNotification: (state, action) => {
      const next = action.payload;
      const index = state.notifications.findIndex((item) => item.id === next.id);
      if (index >= 0) state.notifications[index] = next;
      else state.notifications.unshift(next);
      state.unreadCount = state.notifications.filter((item) => !item.is_read).length;
    },
    // Real-time updates from WebSocket (system notifications)
    incrementUnreadCount: (state) => {
      state.unreadCount += 1;
    },
    setUnreadCount: (state, action) => {
      state.unreadCount = action.payload;
    },
    // Real-time updates from WebSocket (chat messages)
    incrementMessageUnreadCount: (state) => {
      state.messageUnreadCount += 1;
    },
    setMessageUnreadCount: (state, action) => {
      state.messageUnreadCount = action.payload;
    },
    decrementMessageUnreadCount: (state, action) => {
      const amount = action.payload || 1;
      state.messageUnreadCount = Math.max(0, state.messageUnreadCount - amount);
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchNotifications
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        // Handle paginated response from DRF PageNumberPagination
        state.notifications = action.payload.results || action.payload;
        // Calculate unread count
        state.unreadCount = state.notifications.filter(notif => !notif.is_read).length;
      })
      .addCase(fetchNotifications.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
      })
      // markNotificationAsRead
      .addCase(markNotificationAsRead.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(markNotificationAsRead.fulfilled, (state, _action) => {
        state.loading = false;
        // Update the notification in the array
        const index = state.notifications.findIndex(notif => notif.id === _action.payload.id);
        if (index !== -1) {
          state.notifications[index] = _action.payload;
        }
        // Recalculate unread count
        state.unreadCount = state.notifications.filter(notif => !notif.is_read).length;
      })
      .addCase(markNotificationAsRead.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
      })
      // markAllNotificationsAsRead
      .addCase(markAllNotificationsAsRead.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(markAllNotificationsAsRead.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        // Backend returns { message: 'All notifications marked as read' }
        // So we mark all current notifications as read locally
        state.notifications = state.notifications.map(notif => ({ ...notif, is_read: true }));
        state.unreadCount = 0;
      })
      .addCase(markAllNotificationsAsRead.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // deleteNotification
      .addCase(deleteNotification.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteNotification.fulfilled, (state, action) => {
        state.loading = false;
        state.notifications = state.notifications.filter(notif => notif.id !== action.payload);
        state.unreadCount = state.notifications.filter(notif => !notif.is_read).length;
      })
      .addCase(deleteNotification.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearSuccess, incrementUnreadCount, setUnreadCount, incrementMessageUnreadCount, setMessageUnreadCount, decrementMessageUnreadCount } = notificationSlice.actions;

export default notificationSlice.reducer;