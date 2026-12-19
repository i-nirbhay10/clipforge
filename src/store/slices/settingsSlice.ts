import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  ExportFrameRate,
  ExportResolution,
} from '../../features/export/types';
import { generateId } from '../../utils';

export type AppThemeMode = 'dark' | 'light';

export type AppLanguage =
  | 'English'
  | 'Spanish'
  | 'French'
  | 'German'
  | 'Hindi'
  | 'Japanese';

export const APP_LANGUAGES: readonly AppLanguage[] = [
  'English',
  'Spanish',
  'French',
  'German',
  'Hindi',
  'Japanese',
] as const;

export const AVATAR_ACCENTS: readonly string[] = [
  '#005C55',
  '#0F766E',
  '#D97706',
  '#466460',
  '#2563EB',
  '#BA1A1A',
] as const;

export interface UserProfile {
  username: string;
  email: string;
  avatarAccent: string;
}

export interface UserPreferences {
  themeMode: AppThemeMode;
  defaultExportResolution: ExportResolution;
  defaultFrameRate: ExportFrameRate;
  autoSaveEnabled: boolean;
  autoSaveIntervalSec: 30 | 60 | 120;
  language: AppLanguage;
}

export interface ExportHistoryEntry {
  id: string;
  projectName: string;
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  fileSizeBytes: number;
  exportedAt: number;
}

export interface SettingsState {
  hasCompletedOnboarding: boolean;
  profile: UserProfile;
  preferences: UserPreferences;
  downloadHistory: ExportHistoryEntry[];
}

const initialState: SettingsState = {
  hasCompletedOnboarding: false,
  profile: {
    username: 'Clipforge Creator',
    email: 'creator@clipforge.studio',
    avatarAccent: '#005C55',
  },
  preferences: {
    themeMode: 'light',
    defaultExportResolution: '1080p',
    defaultFrameRate: 30,
    autoSaveEnabled: true,
    autoSaveIntervalSec: 60,
    language: 'English',
  },
  downloadHistory: [],
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    updateUserProfile(
      state,
      action: PayloadAction<Partial<UserProfile>>,
    ) {
      if (action.payload.username !== undefined) {
        const trimmed = action.payload.username.trim();
        if (trimmed) {
          state.profile.username = trimmed;
        }
      }
      if (action.payload.email !== undefined) {
        const trimmed = action.payload.email.trim();
        if (trimmed) {
          state.profile.email = trimmed;
        }
      }
      if (action.payload.avatarAccent !== undefined) {
        state.profile.avatarAccent = action.payload.avatarAccent;
      }
    },
    setThemeMode(state, action: PayloadAction<AppThemeMode>) {
      state.preferences.themeMode = action.payload;
    },
    setDefaultExportResolution(
      state,
      action: PayloadAction<ExportResolution>,
    ) {
      state.preferences.defaultExportResolution = action.payload;
    },
    setDefaultFrameRate(state, action: PayloadAction<ExportFrameRate>) {
      state.preferences.defaultFrameRate = action.payload;
    },
    setAutoSaveEnabled(state, action: PayloadAction<boolean>) {
      state.preferences.autoSaveEnabled = action.payload;
    },
    setAutoSaveIntervalSec(state, action: PayloadAction<30 | 60 | 120>) {
      state.preferences.autoSaveIntervalSec = action.payload;
    },
    setAppLanguage(state, action: PayloadAction<AppLanguage>) {
      state.preferences.language = action.payload;
    },
    recordExportHistory(
      state,
      action: PayloadAction<{
        projectName: string;
        resolution: ExportResolution;
        frameRate: ExportFrameRate;
        fileSizeBytes: number;
      }>,
    ) {
      state.downloadHistory.unshift({
        id: generateId('exp'),
        projectName: action.payload.projectName,
        resolution: action.payload.resolution,
        frameRate: action.payload.frameRate,
        fileSizeBytes: action.payload.fileSizeBytes,
        exportedAt: Date.now(),
      });
    },
    clearDownloadHistory(state) {
      state.downloadHistory = [];
    },
    setOnboardingCompleted(state, action: PayloadAction<boolean>) {
      state.hasCompletedOnboarding = action.payload;
    },
    hydrateSettings(state, action: PayloadAction<Partial<SettingsState>>) {
      if (typeof action.payload.hasCompletedOnboarding === 'boolean') {
        state.hasCompletedOnboarding = action.payload.hasCompletedOnboarding;
      }
      if (action.payload.profile) {
        state.profile = {
          ...state.profile,
          ...action.payload.profile,
        };
      }
      if (action.payload.preferences) {
        state.preferences = {
          ...state.preferences,
          ...action.payload.preferences,
        };
      }
      if (Array.isArray(action.payload.downloadHistory)) {
        state.downloadHistory = action.payload.downloadHistory;
      }
    },
  },
});

export const {
  updateUserProfile,
  setThemeMode,
  setDefaultExportResolution,
  setDefaultFrameRate,
  setAutoSaveEnabled,
  setAutoSaveIntervalSec,
  setAppLanguage,
  recordExportHistory,
  clearDownloadHistory,
  setOnboardingCompleted,
  hydrateSettings,
} = settingsSlice.actions;

export const settingsReducer = settingsSlice.reducer;
