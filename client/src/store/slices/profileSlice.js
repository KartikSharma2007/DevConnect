import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosInstance from '../../utils/axios';

const errorOf = (error) =>
  error.response?.data || { message: error.message || 'Network error - is the server running?' };

// Always re-read the full profile after a change so profile strength, checklist and sections stay in sync
const readFullProfile = async () => (await axiosInstance.get('/users/me/profile/')).data;

// Which API path each profile section uses
const SECTION_PATHS = {
  experiences: 'experiences',
  education: 'education',
  portfolio_projects: 'projects',
  certifications: 'certifications',
};

// Async thunks
export const fetchProfile = createAsyncThunk(
  'profile/fetchProfile',
  async (userId, { rejectWithValue }) => {
    try {
      const url = userId ? `/users/${userId}/profile/` : `/users/me/profile/`;
      const profileResponse = await axiosInstance.get(url);
      // Also fetch connections count
      try {
        const connectionsUrl = userId ? `/users/${userId}/connections/count/` : `/users/me/connections/count/`;
        const connectionsResponse = await axiosInstance.get(connectionsUrl);
        const connectionsCount = connectionsResponse.data.count !== undefined
          ? connectionsResponse.data.count
          : connectionsResponse.data;
        profileResponse.data.connectionsCount = connectionsCount || 0;
      } catch {
        // keep the count that came with the profile
      }
      return profileResponse.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const updateProfile = createAsyncThunk(
  'profile/updateProfile',
  async (profileData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.patch(`/users/me/profile/`, profileData);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const uploadAvatar = createAsyncThunk(
  'profile/uploadAvatar',
  async (file, { rejectWithValue }) => {
    try {
      console.log('[profileSlice] uploadAvatar called with file:', file.name, 'size:', file.size);
      const formData = new FormData();
      formData.append('avatar', file);
      console.log('[profileSlice] Sending PATCH to /users/me/profile/ with avatar');
      const response = await axiosInstance.patch(`/users/me/profile/`, formData);
      console.log('[profileSlice] uploadAvatar response:', response.data);
      return response.data;
    } catch (error) {
      console.error('[profileSlice] uploadAvatar error:', error);
      return rejectWithValue(errorOf(error));
    }
  }
);

// Create (no id) or update (with id) an item in experiences / education / portfolio_projects / certifications
export const saveProfileSection = createAsyncThunk(
  'profile/saveSection',
  async ({ section, id, data }, { rejectWithValue }) => {
    try {
      const base = `/users/me/profile/${SECTION_PATHS[section]}/`;
      if (id) {
        await axiosInstance.patch(`${base}${id}/`, data);
      } else {
        await axiosInstance.post(base, data);
      }
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const deleteProfileSection = createAsyncThunk(
  'profile/deleteSection',
  async ({ section, id }, { rejectWithValue }) => {
    try {
      // Handle owned projects (from projects app) differently
      if (section === 'owned_projects') {
        await axiosInstance.delete(`/projects/${id}/delete/`);
      } else {
        await axiosInstance.delete(`/users/me/profile/${SECTION_PATHS[section]}/${id}/`);
      }
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// skillData: { skill_id, proficiency }
export const addSkillToProfile = createAsyncThunk(
  'profile/addSkill',
  async (skillData, { rejectWithValue }) => {
    try {
      await axiosInstance.post(`/users/me/profile/skills/`, skillData);
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// skillId is the Skill's id (not the UserSkill id)
export const removeSkillFromProfile = createAsyncThunk(
  'profile/removeSkill',
  async (skillId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/users/me/profile/skills/${skillId}/`);
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// interestData: { interest_id }
export const addInterestToProfile = createAsyncThunk(
  'profile/addInterest',
  async (interestData, { rejectWithValue }) => {
    try {
      await axiosInstance.post(`/users/me/profile/interests/`, interestData);
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

export const removeInterestFromProfile = createAsyncThunk(
  'profile/removeInterest',
  async (interestId, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/users/me/profile/interests/${interestId}/`);
      return await readFullProfile();
    } catch (error) {
      return rejectWithValue(errorOf(error));
    }
  }
);

// Replace the stored profile but keep the connections count we already know
const applyProfile = (state, payload) => {
  const connectionsCount = state.profile?.connectionsCount ?? payload.connectionsCount;
  state.profile = { ...payload, connectionsCount };
};

const profileSlice = createSlice({
  name: 'profile',
  initialState: {
    profile: null,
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
      // fetchProfile
      .addCase(fetchProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.profile = action.payload;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // updateProfile
      .addCase(updateProfile.pending, (state) => {
        state.error = null;
        state.success = false;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.success = true;
        applyProfile(state, action.payload);
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.error = action.payload;
        state.success = false;
      })
      // uploadAvatar
      .addCase(uploadAvatar.fulfilled, (state, action) => {
        applyProfile(state, action.payload);
      })
      // everything below returns the full, refreshed profile
      .addMatcher(
        (action) =>
          [
            saveProfileSection.fulfilled,
            deleteProfileSection.fulfilled,
            addSkillToProfile.fulfilled,
            removeSkillFromProfile.fulfilled,
            addInterestToProfile.fulfilled,
            removeInterestFromProfile.fulfilled,
          ].some((thunk) => thunk.match(action)),
        (state, action) => {
          applyProfile(state, action.payload);
        }
      );
  },
});

export const { clearError, clearSuccess } = profileSlice.actions;

export default profileSlice.reducer;