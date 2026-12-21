import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAllSettings, updateAppearanceSettings } from '../store/slices/settingsSlice';
import axiosInstance from '../utils/axios';

const AppearanceContext = createContext(null);

const DEFAULT_SETTINGS = {
  theme: 'system',
  font_size: 'medium',
  density: 'comfortable',
  language: 'en',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  date_format: 'YYYY-MM-DD',
  time_format: '24h',
  reduced_motion: false,
  high_contrast: false,
  screen_reader_optimized: false,
  sidebar_collapsed: false,
  show_online_status: true,
};

// Font size scale factors
const FONT_SIZE_SCALE = {
  small: 0.875,
  medium: 1,
  large: 1.125,
  xlarge: 1.25,
};

// Density scale factors
const DENSITY_SCALE = {
  compact: 0.75,
  comfortable: 1,
  spacious: 1.5,
};

// Supported languages
const SUPPORTED_LANGUAGES = {
  en: { code: 'en', name: 'English', nativeName: 'English' },
  hi: { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  es: { code: 'es', name: 'Spanish', nativeName: 'Español' },
  fr: { code: 'fr', name: 'French', nativeName: 'Français' },
  de: { code: 'de', name: 'German', nativeName: 'Deutsch' },
  ja: { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  zh: { code: 'zh', name: 'Chinese', nativeName: '中文' },
};

// Common IANA timezones
const COMMON_TIMEZONES = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/New_York', label: 'America/New_York (Eastern Time)' },
  { value: 'America/Chicago', label: 'America/Chicago (Central Time)' },
  { value: 'America/Denver', label: 'America/Denver (Mountain Time)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (Pacific Time)' },
  { value: 'America/Toronto', label: 'America/Toronto (Eastern Time - Canada)' },
  { value: 'America/Vancouver', label: 'America/Vancouver (Pacific Time - Canada)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET/CEST)' },
  { value: 'Europe/Madrid', label: 'Europe/Madrid (CET/CEST)' },
  { value: 'Europe/Rome', label: 'Europe/Rome (CET/CEST)' },
  { value: 'Europe/Amsterdam', label: 'Europe/Amsterdam (CET/CEST)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Asia/Hong_Kong', label: 'Asia/Hong_Kong (HKT)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'Asia/Shanghai (CST)' },
  { value: 'Asia/Seoul', label: 'Asia/Seoul (KST)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)' },
  { value: 'Australia/Melbourne', label: 'Australia/Melbourne (AEST/AEDT)' },
  { value: 'Pacific/Auckland', label: 'Pacific/Auckland (NZST/NZDT)' },
];

export const AppearanceProvider = ({ children }) => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const appearance = useSelector((state) => state.settings.appearance);
  const settingsLoading = useSelector((state) => state.settings.loading);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Apply theme to document
  const applyTheme = useCallback((theme) => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      // system
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
    localStorage.setItem('theme', theme);
  }, []);

  // Apply font size
  const applyFontSize = useCallback((fontSize) => {
    const root = document.documentElement;
    const scale = FONT_SIZE_SCALE[fontSize] || 1;
    root.style.setProperty('--font-scale', scale);
    // Also set base font size on html element for rem calculations
    root.style.fontSize = `${16 * scale}px`;
  }, []);

  // Apply content density
  const applyDensity = useCallback((density) => {
    const root = document.documentElement;
    const scale = DENSITY_SCALE[density] || 1;
    root.style.setProperty('--density-scale', scale);
  }, []);

  // Apply reduced motion
  const applyReducedMotion = useCallback((reduced) => {
    const root = document.documentElement;
    if (reduced) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
  }, []);

  // Apply high contrast
  const applyHighContrast = useCallback((highContrast) => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, []);

  // Load settings from backend on auth
  useEffect(() => {
    if (isAuthenticated && user) {
      dispatch(fetchAllSettings()).then(() => {
        setIsInitialized(true);
      });
    } else if (!isAuthenticated) {
      // Load from localStorage for unauthenticated users
      const savedTheme = localStorage.getItem('theme') || 'system';
      const savedFontSize = localStorage.getItem('font_size') || 'medium';
      const savedDensity = localStorage.getItem('density') || 'comfortable';
      const savedLanguage = localStorage.getItem('language') || 'en';
      const savedTimezone = localStorage.getItem('timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone;

      setSettings(prev => ({
        ...prev,
        theme: savedTheme,
        font_size: savedFontSize,
        density: savedDensity,
        language: savedLanguage,
        timezone: savedTimezone,
      }));
      setIsInitialized(true);
    }
  }, [isAuthenticated, user, dispatch]);

  // Apply settings when they change
  useEffect(() => {
    if (appearance && isInitialized) {
      const newSettings = {
        theme: appearance.theme || 'system',
        font_size: appearance.font_size || 'medium',
        density: appearance.density || 'comfortable',
        language: appearance.language || 'en',
        timezone: appearance.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        date_format: appearance.date_format || 'YYYY-MM-DD',
        time_format: appearance.time_format || '24h',
        reduced_motion: appearance.reduced_motion || false,
        high_contrast: appearance.high_contrast || false,
        screen_reader_optimized: appearance.screen_reader_optimized || false,
        sidebar_collapsed: appearance.sidebar_collapsed || false,
        show_online_status: appearance.show_online_status !== false,
      };
      setSettings(newSettings);
    }
  }, [appearance, isInitialized]);

  // Apply theme when settings change
  useEffect(() => {
    if (isInitialized) {
      applyTheme(settings.theme);
    }
  }, [settings.theme, isInitialized, applyTheme]);

  // Apply font size when settings change
  useEffect(() => {
    if (isInitialized) {
      applyFontSize(settings.font_size);
    }
  }, [settings.font_size, isInitialized, applyFontSize]);

  // Apply density when settings change
  useEffect(() => {
    if (isInitialized) {
      applyDensity(settings.density);
    }
  }, [settings.density, isInitialized, applyDensity]);

  // Apply reduced motion when settings change
  useEffect(() => {
    if (isInitialized) {
      applyReducedMotion(settings.reduced_motion);
    }
  }, [settings.reduced_motion, isInitialized, applyReducedMotion]);

  // Apply high contrast when settings change
  useEffect(() => {
    if (isInitialized) {
      applyHighContrast(settings.high_contrast);
    }
  }, [settings.high_contrast, isInitialized, applyHighContrast]);

  // Save settings to backend
  const saveSettings = useCallback(async (newSettings) => {
    if (!isAuthenticated) {
      // Save to localStorage for unauthenticated users
      Object.entries(newSettings).forEach(([key, value]) => {
        localStorage.setItem(key, value);
      });
      setSettings(prev => ({ ...prev, ...newSettings }));
      return { success: true };
    }

    setIsSaving(true);
    try {
      const result = await dispatch(updateAppearanceSettings(newSettings)).unwrap();
      setSettings(prev => ({ ...prev, ...newSettings }));
      return { success: true, data: result };
    } catch (error) {
      console.error('Failed to save appearance settings:', error);
      return { success: false, error: error.message || 'Failed to save settings' };
    } finally {
      setIsSaving(false);
    }
  }, [dispatch, isAuthenticated]);

  // Update a single setting
  const updateSetting = useCallback(async (key, value) => {
    const newSettings = { [key]: value };
    setSettings(prev => ({ ...prev, ...newSettings }));

    // Apply immediately for visual feedback
    switch (key) {
      case 'theme':
        applyTheme(value);
        break;
      case 'font_size':
        applyFontSize(value);
        break;
      case 'density':
        applyDensity(value);
        break;
      case 'reduced_motion':
        applyReducedMotion(value);
        break;
      case 'high_contrast':
        applyHighContrast(value);
        break;
    }

    // Save to backend
    return saveSettings(newSettings);
  }, [applyTheme, applyFontSize, applyDensity, applyReducedMotion, applyHighContrast, saveSettings]);

  // Initialize system theme listener
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (settings.theme === 'system' && isInitialized) {
        applyTheme('system');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [settings.theme, isInitialized, applyTheme]);

  // Reset settings to defaults
  const resetToDefaults = useCallback(async () => {
    const defaultSettings = {
      theme: 'system',
      font_size: 'medium',
      density: 'comfortable',
      reduced_motion: false,
      high_contrast: false,
    };
    setSettings(prev => ({ ...prev, ...defaultSettings }));
    applyTheme(defaultSettings.theme);
    applyFontSize(defaultSettings.font_size);
    applyDensity(defaultSettings.density);
    applyReducedMotion(defaultSettings.reduced_motion);
    applyHighContrast(defaultSettings.high_contrast);

    if (isAuthenticated) {
      await saveSettings(defaultSettings);
    } else {
      Object.entries(defaultSettings).forEach(([key, value]) => {
        localStorage.setItem(key, value);
      });
    }
  }, [isAuthenticated, applyTheme, applyFontSize, applyDensity, applyReducedMotion, applyHighContrast, saveSettings]);

  // Sync settings with backend
  const syncWithBackend = useCallback(async () => {
    if (!isAuthenticated) return { success: false, error: 'Not authenticated' };
    try {
      setIsSaving(true);
      const response = await axiosInstance.get('/auth/me/settings/');
      const appearance = response.data.appearance;
      if (appearance) {
        const newSettings = {
          theme: appearance.theme || 'system',
          font_size: appearance.font_size || 'medium',
          density: appearance.density || 'comfortable',
          reduced_motion: appearance.reduced_motion || false,
          high_contrast: appearance.high_contrast || false,
        };
        setSettings(prev => ({ ...prev, ...newSettings }));
        applyTheme(newSettings.theme);
        applyFontSize(newSettings.font_size);
        applyDensity(newSettings.density);
        applyReducedMotion(newSettings.reduced_motion);
        applyHighContrast(newSettings.high_contrast);
      }
      return { success: true };
    } catch (error) {
      console.error('Failed to sync appearance settings:', error);
      return { success: false, error: error.message || 'Failed to sync settings' };
    } finally {
      setIsSaving(false);
    }
  }, [isAuthenticated, applyTheme, applyFontSize, applyDensity, applyReducedMotion, applyHighContrast]);

  const value = {
    settings,
    isInitialized,
    isSaving,
    updateSetting,
    saveSettings,
    resetToDefaults,
    syncWithBackend,
    SUPPORTED_LANGUAGES,
    COMMON_TIMEZONES,
    FONT_SIZE_SCALE,
    DENSITY_SCALE,
  };

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
};

export const useAppearance = () => {
  const context = useContext(AppearanceContext);
  if (!context) {
    throw new Error('useAppearance must be used within an AppearanceProvider');
  }
  return context;
};

export { AppearanceContext };

// Utility functions for formatting dates with user's timezone and format preferences
export const formatDate = (date, options = {}) => {
  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return '';

  const formatOptions = {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...options,
  };

  try {
    return new Intl.DateTimeFormat(undefined, formatOptions).format(dateObj);
  } catch (error) {
    return dateObj.toLocaleDateString();
  }
};

export const formatTime = (date, options = {}) => {
  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return '';

  const formatOptions = {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...options,
  };

  try {
    return new Intl.DateTimeFormat(undefined, formatOptions).format(dateObj);
  } catch (error) {
    return dateObj.toLocaleTimeString();
  }
};

export const formatDateTime = (date, options = {}) => {
  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return '';

  const formatOptions = {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...options,
  };

  try {
    return new Intl.DateTimeFormat(undefined, formatOptions).format(dateObj);
  } catch (error) {
    return dateObj.toLocaleString();
  }
};

export const formatRelativeTime = (date) => {
  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return '';

  const now = new Date();
  const diffMs = now - dateObj;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  const t = (key, count) => {
    // Simple pluralization for English
    if (settings.language === 'en') {
      return count === 1 ? key : key + 's';
    }
    return key;
  };

  if (diffSecs < 60) return 'just now';
  if (diffMins < 60) return `${diffMins} ${t('minute', diffMins)} ago`;
  if (diffHours < 24) return `${diffHours} ${t('hour', diffHours)} ago`;
  if (diffDays < 7) return `${diffDays} ${t('day', diffDays)} ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} ${t('week', Math.floor(diffDays / 7))} ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} ${t('month', Math.floor(diffDays / 30))} ago`;
  return `${Math.floor(diffDays / 365)} ${t('year', Math.floor(diffDays / 365))} ago`;
};

export default AppearanceContext;