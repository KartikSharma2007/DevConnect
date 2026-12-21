import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const searchDevelopers = createAsyncThunk(
  'search/searchDevelopers',
  async (params, { rejectWithValue }) => {
    try {
      // params can be a string (query) or object { q: query, page_size: N }
      const queryParams = typeof params === 'string' ? { q: params } : { q: params?.q || '', page_size: params?.page_size };
      const response = await axiosInstance.get(`/developers/search/`, { params: queryParams });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const searchProjects = createAsyncThunk(
  'search/searchProjects',
  async (query, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/projects/search/`, { params: { q: query } });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const searchPosts = createAsyncThunk(
  'search/searchPosts',
  async (query, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/posts/search/`, { params: { q: query } });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchSuggestions = createAsyncThunk(
  'search/fetchSuggestions',
  async (query, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/search/suggestions/`, { params: { q: query } });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const searchSlice = createSlice({
  name: 'search',
  initialState: {
    developers: [],
    projects: [],
    posts: [],
    suggestions: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearResults: (state) => {
      state.developers = [];
      state.projects = [];
      state.posts = [];
      state.suggestions = [];
    },
  },
  extraReducers: (builder) => {
    builder
      // searchDevelopers
      .addCase(searchDevelopers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchDevelopers.fulfilled, (state, action) => {
        state.loading = false;
        // API returns paginated response {count, next, previous, results}
        state.developers = action.payload.results || action.payload;
      })
      .addCase(searchDevelopers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // searchProjects
      .addCase(searchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchProjects.fulfilled, (state, action) => {
        state.loading = false;
        state.projects = action.payload.results || action.payload;
      })
      .addCase(searchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // searchPosts
      .addCase(searchPosts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchPosts.fulfilled, (state, action) => {
        state.loading = false;
        state.posts = action.payload.results || action.payload;
      })
      .addCase(searchPosts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchSuggestions
      .addCase(fetchSuggestions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSuggestions.fulfilled, (state, action) => {
        state.loading = false;
        state.suggestions = action.payload;
      })
      .addCase(fetchSuggestions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearResults } = searchSlice.actions;

export default searchSlice.reducer;