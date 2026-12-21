import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

// Async thunks
export const fetchProjects = createAsyncThunk(
  'project/fetchProjects',
  async (filters = {}, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/projects/`, { params: filters });
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchProjectById = createAsyncThunk(
  'project/fetchProjectById',
  async (projectId, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/projects/${projectId}/`);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const createProject = createAsyncThunk(
  'project/create',
  async (projectData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.post(`/projects/create/`, projectData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const updateProject = createAsyncThunk(
  'project/update',
  async (projectData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.patch(`/projects/${projectData.id}/update/`, projectData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const deleteProject = createAsyncThunk(
  'project/delete',
  async (projectId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/projects/${projectId}/delete/`);
      return projectId;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const fetchProjectMembers = createAsyncThunk(
  'project/fetchMembers',
  async (projectId, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/projects/${projectId}/members/`);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const sendProjectInvitation = createAsyncThunk(
  'project/sendInvitation',
  async (invitationData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.post(`/projects/${invitationData.projectId}/invitations/send/`, invitationData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const respondToProjectInvitation = createAsyncThunk(
  'project/respondInvitation',
  async ({ invitationId, response }, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.patch(`/projects/invitations/${invitationId}/respond/`, { status: response === 'accept' ? 'accepted' : response === 'reject' ? 'rejected' : response });
      return { invitationId, response };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const sendProjectJoinRequest = createAsyncThunk(
  'project/sendJoinRequest',
  async (joinRequestData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.post(`/projects/${joinRequestData.projectId}/join-requests/create/`, joinRequestData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const respondToProjectJoinRequest = createAsyncThunk(
  'project/respondJoinRequest',
  async ({ requestId, response }, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.patch(`/projects/join-requests/${requestId}/respond/`, { status: response === 'accept' ? 'accepted' : response === 'reject' ? 'rejected' : response });
      return { requestId, response };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

// Task async thunks
export const fetchProjectTasks = createAsyncThunk(
  'project/fetchTasks',
  async (projectId, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.get(`/projects/${projectId}/tasks/`);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const createTask = createAsyncThunk(
  'project/createTask',
  async (taskData, { rejectWithValue }) => {
    try {
      const _response = await axiosInstance.post(`/projects/${taskData.projectId}/tasks/`, taskData);
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const updateTaskStatus = createAsyncThunk(
  'project/updateTaskStatus',
  async ({ taskId, status, projectId }, { rejectWithValue, getState }) => {
    try {
      const state = getState().project;
      const pid = projectId ?? state.tasks.find((t) => t.id === taskId)?.project ?? state.project?.id;
      const _response = await axiosInstance.patch(`/projects/${pid}/tasks/${taskId}/`, { status });
      return _response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

export const deleteTask = createAsyncThunk(
  'project/deleteTask',
  async (arg, { rejectWithValue, getState }) => {
    try {
      const taskId = typeof arg === 'object' ? arg.taskId : arg;
      const state = getState().project;
      const pid = (typeof arg === 'object' && arg.projectId) || state.tasks.find((t) => t.id === taskId)?.project || state.project?.id;
      await axiosInstance.delete(`/projects/${pid}/tasks/${taskId}/`);
      return taskId;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: error.message || 'Network error - is the server running?' });
    }
  }
);

const projectSlice = createSlice({
  name: 'project',
  initialState: {
    projects: [],
    project: null,
    members: [],
    tasks: [],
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
      // fetchProjects
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        // The API is paginated ({ results: [...] }); keep a plain array in the store
        state.projects = Array.isArray(action.payload) ? action.payload : action.payload.results || [];
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchProjectById
      .addCase(fetchProjectById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjectById.fulfilled, (state, action) => {
        state.loading = false;
        state.project = action.payload;
      })
      .addCase(fetchProjectById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // createProject
      .addCase(createProject.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(createProject.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.projects = [action.payload, ...(Array.isArray(state.projects) ? state.projects : [])];
      })
      .addCase(createProject.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateProject
      .addCase(updateProject.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateProject.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        // Update the project in the projects array
        const index = state.projects.findIndex(p => p.id === action.payload.id);
        if (index !== -1) {
          state.projects[index] = action.payload;
        }
        // Also update the current project if it's the same
        if (state.project && state.project.id === action.payload.id) {
          state.project = action.payload;
        }
      })
      .addCase(updateProject.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // deleteProject
      .addCase(deleteProject.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteProject.fulfilled, (state, action) => {
        state.loading = false;
        state.projects = state.projects.filter(p => p.id !== action.payload);
        if (state.project && state.project.id === action.payload) {
          state.project = null;
        }
      })
      .addCase(deleteProject.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // fetchProjectMembers
      .addCase(fetchProjectMembers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjectMembers.fulfilled, (state, action) => {
        state.loading = false;
        state.members = action.payload;
      })
      .addCase(fetchProjectMembers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // sendProjectInvitation
      .addCase(sendProjectInvitation.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(sendProjectInvitation.fulfilled, (state, _action) => {
        state.loading = false;
        state.success = true;
      })
      .addCase(sendProjectInvitation.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // respondToProjectInvitation
      .addCase(respondToProjectInvitation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(respondToProjectInvitation.fulfilled, (state, _action) => {
        state.loading = false;
        // We could update the invitation status, but for simplicity we'll just note success
      })
      .addCase(respondToProjectInvitation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // sendProjectJoinRequest
      .addCase(sendProjectJoinRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(sendProjectJoinRequest.fulfilled, (state, _action) => {
        state.loading = false;
        state.success = true;
      })
      .addCase(sendProjectJoinRequest.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // respondToProjectJoinRequest
      .addCase(respondToProjectJoinRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(respondToProjectJoinRequest.fulfilled, (state, _action) => {
        state.loading = false;
        // Update the join request status in the project's join requests (if we have them)
      })
      .addCase(respondToProjectJoinRequest.rejected, (state, _action) => {
        state.loading = false;
        state.error = _action.payload;
        state.success = false;
      })
      // fetchProjectTasks
      .addCase(fetchProjectTasks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjectTasks.fulfilled, (state, action) => {
        state.loading = false;
        // The API is paginated ({ results: [...] }); keep a plain array in the store
        state.tasks = Array.isArray(action.payload) ? action.payload : action.payload.results || [];
      })
      .addCase(fetchProjectTasks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // createTask
      .addCase(createTask.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.success = false;
      })
      .addCase(createTask.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        if (action.payload) {
          state.tasks = [...state.tasks, action.payload];
        }
      })
      .addCase(createTask.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
        state.success = false;
      })
      // updateTaskStatus
      .addCase(updateTaskStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateTaskStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        // Update the task in the tasks array
        const index = state.tasks.findIndex(task => task.id === action.payload.id);
        if (index !== -1) {
          state.tasks[index] = action.payload;
        }
      })
      .addCase(updateTaskStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // deleteTask
      .addCase(deleteTask.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.loading = false;
        state.tasks = state.tasks.filter(task => task.id !== action.payload);
      })
      .addCase(deleteTask.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError, clearSuccess } = projectSlice.actions;

export default projectSlice.reducer;