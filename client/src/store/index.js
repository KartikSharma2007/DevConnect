import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import userReducer from './slices/userSlice';
import profileReducer from './slices/profileSlice';
import connectionReducer from './slices/connectionSlice';
import projectReducer from './slices/projectSlice';
import chatReducer from './slices/chatSlice';
import notificationReducer from './slices/notificationSlice';
import notificationPreferencesReducer from './slices/notificationPreferencesSlice';
import searchReducer from './slices/searchSlice';
import uiReducer from './slices/uiSlice';
import settingsReducer from './slices/settingsSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    user: userReducer,
    profile: profileReducer,
    connection: connectionReducer,
    project: projectReducer,
    chat: chatReducer,
    notification: notificationReducer,
    notificationPreferences: notificationPreferencesReducer,
    search: searchReducer,
    ui: uiReducer,
    settings: settingsReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export default store;