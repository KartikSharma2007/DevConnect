import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const startConversation = createAsyncThunk(
  'chat/startConversation',
  async (userId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`/chat/conversations/create/`, { user_id: userId });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchConversations = createAsyncThunk(
  'chat/fetchConversations',
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/chat/conversations/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchConversationById = createAsyncThunk(
  'chat/fetchConversationById',
  async (conversationId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/chat/conversations/${conversationId}/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (conversationId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/chat/conversations/${conversationId}/messages/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async (messageData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(
        `/chat/conversations/${messageData.conversationId}/messages/send/`,
        { content: messageData.content }
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const markMessageAsRead = createAsyncThunk(
  'chat/markMessageAsRead',
  async (messageId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch(`/chat/messages/${messageId}/read/`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const startTyping = createAsyncThunk(
  'chat/startTyping',
  async (typingData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`/chat/conversations/${typingData.conversationId}/typing/`, typingData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const stopTyping = createAsyncThunk(
  'chat/stopTyping',
  async (typingData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(`/chat/conversations/${typingData.conversationId}/typing/stop/`, typingData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const deleteMessage = createAsyncThunk(
  'chat/deleteMessage',
  async ({ conversationId, messageId }, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/chat/conversations/${conversationId}/messages/${messageId}/`);
      return { conversationId, messageId };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    conversations: [],
    conversation: null,
    messages: [],
    loading: false,
    error: null,
    success: false,
    typingUsers: {}, // conversationId => array of userIds who are typing
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSuccess: (state) => {
      state.success = false;
    },
    setConversation: (state, action) => {
      state.conversation = action.payload;
    },
    addMessage: (state, action) => {
      // Avoid duplicates
      if (!state.messages.some((m) => m.id === action.payload.id)) {
        state.messages.push(action.payload);
      }
    },
    removeMessage: (state, action) => {
      const { messageId } = action.payload;
      state.messages = state.messages.filter((m) => m.id !== messageId);
    },
    setTyping: (state, action) => {
      const { conversationId, userId, isTyping } = action.payload;
      if (!state.typingUsers[conversationId]) {
        state.typingUsers[conversationId] = [];
      }
      if (isTyping) {
        if (!state.typingUsers[conversationId].includes(userId)) {
          state.typingUsers[conversationId].push(userId);
        }
      } else {
        state.typingUsers[conversationId] = state.typingUsers[conversationId].filter(id => id !== userId);
      }
    },
    clearTyping: (state, action) => {
      const { conversationId } = action.payload;
      delete state.typingUsers[conversationId];
    },
    // Real-time updates from WebSocket
    updateConversationLastMessage: (state, action) => {
      const message = action.payload;
      const convs = Array.isArray(state.conversations) ? state.conversations : [];
      const idx = convs.findIndex((c) => c.id === message.conversation_id || c.id === message.conversation);
      if (idx !== -1) {
        const updated = {
          ...convs[idx],
          last_message: {
            id: message.id,
            content: message.content,
            timestamp: message.timestamp,
            sender_id: message.sender_id,
            sender_username: message.sender_username,
            is_read: false,
          },
        };
        state.conversations = [updated, ...convs.filter((_, i) => i !== idx)];
      }
    },
    incrementConversationUnread: (state, action) => {
      const conversationId = action.payload;
      const convIdx = (state.conversations || []).findIndex((c) => c.id === conversationId);
      if (convIdx !== -1) {
        state.conversations[convIdx].unread_count = (state.conversations[convIdx].unread_count || 0) + 1;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // startConversation
      .addCase(startConversation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(startConversation.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.conversation = action.payload;
        // Add to conversations list if not already there
        // Ensure conversations is an array
        const conversations = Array.isArray(state.conversations) ? state.conversations : [];
        if (!conversations.some(c => c.id === action.payload.id)) {
          state.conversations = [action.payload, ...conversations];
        }
      })
      .addCase(startConversation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // fetchConversations
      .addCase(fetchConversations.pending, () => {})
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.loading = false;
        // Handle paginated response: extract results array from {results: [], count: 0} format
        state.conversations = action.payload.results || action.payload;
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchConversationById
      .addCase(fetchConversationById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchConversationById.fulfilled, (state, action) => {
        state.loading = false;
        state.conversation = action.payload;
      })
      .addCase(fetchConversationById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchMessages
      .addCase(fetchMessages.pending, () => {})
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.loading = false;
        // Handle both paginated ({results: []}) and plain array responses
        state.messages = Array.isArray(action.payload) ? action.payload : (action.payload.results || []);
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // sendMessage
      .addCase(sendMessage.pending, (state) => {
        state.error = null;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        // Add the sent message (avoid duplicates)
        if (!state.messages.some((m) => m.id === action.payload.id)) {
          state.messages.push(action.payload);
        }
        // Keep the conversation list in sync: show this as the latest message and move it to the top
        const sent = action.payload;
        const convs = Array.isArray(state.conversations) ? state.conversations : [];
        const idx = convs.findIndex((c) => c.id === sent.conversation);
        if (idx !== -1) {
          const updated = {
            ...convs[idx],
            last_message: {
              id: sent.id,
              content: sent.content,
              timestamp: sent.timestamp,
              sender_id: sent.sender?.id,
              sender_username: sent.sender?.username,
              is_read: false,
            },
          };
          state.conversations = [updated, ...convs.filter((_, i) => i !== idx)];
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // markMessageAsRead
      .addCase(markMessageAsRead.pending, () => {})
      .addCase(markMessageAsRead.fulfilled, (state, action) => {
        // Update the message in the messages array
        const index = state.messages.findIndex(msg => msg.id === action.payload.id);
        if (index !== -1) {
          state.messages[index] = action.payload;
        }
        // Lower the unread badge in the conversation list
        const convIdx = (state.conversations || []).findIndex((c) => c.id === action.payload.conversation);
        if (convIdx !== -1 && state.conversations[convIdx].unread_count > 0) {
          state.conversations[convIdx].unread_count -= 1;
        }
      })
      .addCase(markMessageAsRead.rejected, () => {})
      // deleteMessage
      .addCase(deleteMessage.fulfilled, (state, action) => {
        const { messageId } = action.payload;
        // Remove from messages array
        state.messages = state.messages.filter(msg => msg.id !== messageId);
      });
  },
});

export const { clearError, clearSuccess, setConversation, addMessage, removeMessage, setTyping, clearTyping, updateConversationLastMessage, incrementConversationUnread } = chatSlice.actions;

export default chatSlice.reducer;