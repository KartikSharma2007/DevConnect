import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const sendConnectionRequest = createAsyncThunk(
  'connection/sendRequest',
  async (receiverId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`/connections/send/`, { receiver_id: receiverId });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const acceptConnectionRequest = createAsyncThunk(
  'connection/acceptRequest',
  async (connectionId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch(`/connections/${connectionId}/accept/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const rejectConnectionRequest = createAsyncThunk(
  'connection/rejectRequest',
  async (connectionId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch(`/connections/${connectionId}/reject/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const removeConnection = createAsyncThunk(
  'connection/remove',
  async (connectionId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/connections/${connectionId}/`);
      return connectionId;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchConnections = createAsyncThunk(
  'connection/fetchConnections',
  async (filters = {}, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/connections/`, { params: filters });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchPendingRequests = createAsyncThunk(
  'connection/fetchPendingRequests',
  async (_arg, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/connections/pending/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const connectionSlice = createSlice({
  name: 'connection',
  initialState: {
    connections: [],
    pendingRequests: [],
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
      // sendConnectionRequest
      .addCase(sendConnectionRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(sendConnectionRequest.fulfilled, (state, _action) => {
        state.loading = false;
        state.success = true;
        // Add the new connection request to pendingRequests or connections based on status
        // We'll assume the response includes the connection object
        // For simplicity, we'll refetch pending requests or connections when needed
      })
      .addCase(sendConnectionRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // acceptConnectionRequest
      .addCase(acceptConnectionRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(acceptConnectionRequest.fulfilled, (state, _action) => {
        state.loading = false;
        state.success = true;
        // Update the connection status in pendingRequests and connections
        // We'll refetch to keep it simple
      })
      .addCase(acceptConnectionRequest.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // rejectConnectionRequest
      .addCase(rejectConnectionRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(rejectConnectionRequest.fulfilled, (state, _action) => {
        state.loading = false;
        state.success = true;
        // Remove from pendingRequests
      })
      .addCase(rejectConnectionRequest.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // removeConnection
      .addCase(removeConnection.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(removeConnection.fulfilled, (state, action) => {
        state.loading = false;
        // Remove the connection from connections array
        state.connections = state.connections.filter(conn => conn.id !== action.payload);
      })
      .addCase(removeConnection.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchConnections
      .addCase(fetchConnections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchConnections.fulfilled, (state, action) => {
        state.loading = false;
        // Handle paginated response from DRF PageNumberPagination
        state.connections = action.payload.results || action.payload;
      })
      .addCase(fetchConnections.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
      })
      // fetchPendingRequests
      .addCase(fetchPendingRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPendingRequests.fulfilled, (state, action) => {
        state.loading = false;
        // Handle paginated response from DRF PageNumberPagination
        state.pendingRequests = action.payload.results || action.payload;
      })
      .addCase(fetchPendingRequests.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
      });
  },
});

export const { clearError, clearSuccess } = connectionSlice.actions;

export default connectionSlice.reducer;