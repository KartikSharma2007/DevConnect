import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    darkMode: localStorage.getItem('darkMode') === 'true' || false,
    sidebarOpen: localStorage.getItem('sidebarOpen') !== 'false', // remembered between visits
    loading: false,
    loadingMessage: '',
    modal: {
      isOpen: false,
      type: null, // e.g., 'edit-profile', 'create-project', etc.
      data: null,
    },
    toast: {
      message: '',
      type: '', // 'success', 'error', 'info', 'warning'
      show: false,
    },
    // For tracking which page/section we are in
    activeSection: 'dashboard', // default
  },
  reducers: {
    toggleDarkMode: (state) => {
      state.darkMode = !state.darkMode;
      localStorage.setItem('darkMode', state.darkMode);
    },
    setDarkMode: (state, action) => {
      state.darkMode = action.payload;
      localStorage.setItem('darkMode', action.payload);
    },
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
      localStorage.setItem('sidebarOpen', state.sidebarOpen);
    },
    setSidebarOpen: (state, action) => {
      state.sidebarOpen = action.payload;
      localStorage.setItem('sidebarOpen', action.payload);
    },
    setLoading: (state, action) => {
      state.loading = action.payload.loading;
      state.loadingMessage = action.payload.message || '';
    },
    clearLoading: (state) => {
      state.loading = false;
      state.loadingMessage = '';
    },
    openModal: (state, action) => {
      state.modal.isOpen = true;
      state.modal.type = action.payload.type;
      state.modal.data = action.payload.data || null;
    },
    closeModal: (state) => {
      state.modal.isOpen = false;
      state.modal.type = null;
      state.modal.data = null;
    },
    showToast: (state, action) => {
      state.toast.message = action.payload.message;
      state.toast.type = action.payload.type;
      state.toast.show = true;
    },
    hideToast: (state) => {
      state.toast.show = false;
    },
    setActiveSection: (state, action) => {
      state.activeSection = action.payload;
    },
  },
});

export const {
  toggleDarkMode,
  setDarkMode,
  toggleSidebar,
  setSidebarOpen,
  setLoading,
  clearLoading,
  openModal,
  closeModal,
  showToast,
  hideToast,
  setActiveSection,
} = uiSlice.actions;

export default uiSlice.reducer;