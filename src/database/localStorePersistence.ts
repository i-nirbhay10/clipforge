import { AppState, AppStateStatus, NativeModules } from 'react-native';
import type { EnhancedStore } from '@reduxjs/toolkit';
import type { RootState } from '../store';
import { hydrateProjects } from '../store/slices/projectsSlice';
import { hydrateSettings, SettingsState } from '../store/slices/settingsSlice';
import type { Project } from '../types';

interface CliporaStorageNativeModule {
  readItem(key: string): Promise<string | null>;
  writeItem(key: string, value: string): Promise<boolean>;
  removeItem(key: string): Promise<boolean>;
}

const PROJECTS_STORAGE_KEY = 'clipora_projects_v1';
const SETTINGS_STORAGE_KEY = 'clipora_settings_v1';
const PROJECTS_DEBOUNCE_MS = 350;

let activeHydrationPromise: Promise<void> | null = null;
let storeHydratedFlag = false;

export function isStoreHydrated(): boolean {
  return storeHydratedFlag;
}

export function hasPendingStoreHydration(): boolean {
  return activeHydrationPromise !== null && !storeHydratedFlag;
}

/**
 * Resolves once the active store hydration pass from native Android storage has
 * settled (or immediately if persistence has not been initialized yet).
 */
export function waitForStoreHydration(): Promise<void> {
  return activeHydrationPromise ?? Promise.resolve();
}

function getNativeStorage(): CliporaStorageNativeModule | null {
  const mod = NativeModules.CliporaStorage as
    | CliporaStorageNativeModule
    | undefined;
  if (
    mod &&
    typeof mod.readItem === 'function' &&
    typeof mod.writeItem === 'function'
  ) {
    return mod;
  }
  return null;
}

export async function readStorageJson<T>(key: string): Promise<T | null> {
  const storage = getNativeStorage();
  if (!storage) {
    return null;
  }
  try {
    const raw = await storage.readItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeStorageJson(
  key: string,
  value: unknown,
): Promise<boolean> {
  const storage = getNativeStorage();
  if (!storage) {
    return false;
  }
  try {
    await storage.writeItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function hydrateStoreFromDisk(
  store: EnhancedStore<RootState>,
): Promise<void> {
  const [persistedProjects, persistedSettings] = await Promise.all([
    readStorageJson<Project[]>(PROJECTS_STORAGE_KEY),
    readStorageJson<Partial<SettingsState>>(SETTINGS_STORAGE_KEY),
  ]);

  if (Array.isArray(persistedProjects) && persistedProjects.length > 0) {
    store.dispatch(hydrateProjects(persistedProjects));
  }

  if (persistedSettings && typeof persistedSettings === 'object') {
    store.dispatch(hydrateSettings(persistedSettings));
  }
}

/**
 * Hydrates persisted local projects & user settings (including onboarding
 * completion, profile fields, preferences, and export history) from app-private
 * Android storage, persists settings immediately, debounces project writes with
 * automatic AppState background/unmount flushing, and preserves any user edits
 * that happen before disk hydration settles.
 */
export function initializeStorePersistence(
  store: EnhancedStore<RootState>,
): () => void {
  let isActive = true;
  let isHydrated = false;
  let dirtyProjectsBeforeHydration = false;
  let dirtySettingsBeforeHydration = false;
  let dirtyProfileBeforeHydration = false;
  let dirtyPrefsBeforeHydration = false;
  let dirtyHistoryBeforeHydration = false;

  const initialState = store.getState();
  let lastProjectsRef = initialState.projects.items;
  let lastSettingsRef = initialState.settings;
  const initialProfileRef = initialState.settings.profile;
  const initialPrefsRef = initialState.settings.preferences;
  const initialHistoryRef = initialState.settings.downloadHistory;
  let pendingProjectsSnapshot: Project[] | null = null;
  let projectsTimer: ReturnType<typeof setTimeout> | null = null;

  storeHydratedFlag = false;

  const flushProjectsNow = () => {
    if (projectsTimer) {
      clearTimeout(projectsTimer);
      projectsTimer = null;
    }
    if (pendingProjectsSnapshot !== null) {
      const snapshot = pendingProjectsSnapshot;
      pendingProjectsSnapshot = null;
      writeStorageJson(PROJECTS_STORAGE_KEY, snapshot);
    }
  };

  const hydrationPromise = (async () => {
    try {
      const [persistedProjects, persistedSettings] = await Promise.all([
        readStorageJson<Project[]>(PROJECTS_STORAGE_KEY),
        readStorageJson<Partial<SettingsState>>(SETTINGS_STORAGE_KEY),
      ]);

      if (!isActive) {
        return;
      }

      if (Array.isArray(persistedProjects) && persistedProjects.length > 0) {
        store.dispatch(hydrateProjects(persistedProjects));
      }

      if (persistedSettings && typeof persistedSettings === 'object') {
        if (dirtySettingsBeforeHydration) {
          // User already changed part of settings before disk load completed:
          // only keep the specific sub-slices actually modified in-session so
          // untouched default values never overwrite saved disk profile/prefs.
          const currentSettings = store.getState().settings;
          const mergedSettings: Partial<SettingsState> = {
            hasCompletedOnboarding:
              currentSettings.hasCompletedOnboarding ||
              Boolean(persistedSettings.hasCompletedOnboarding),
            profile: dirtyProfileBeforeHydration
              ? {
                  ...persistedSettings.profile,
                  ...currentSettings.profile,
                }
              : persistedSettings.profile ?? currentSettings.profile,
            preferences: dirtyPrefsBeforeHydration
              ? {
                  ...persistedSettings.preferences,
                  ...currentSettings.preferences,
                }
              : persistedSettings.preferences ?? currentSettings.preferences,
            downloadHistory: dirtyHistoryBeforeHydration
              ? currentSettings.downloadHistory
              : persistedSettings.downloadHistory ??
                currentSettings.downloadHistory,
          };
          store.dispatch(hydrateSettings(mergedSettings));
        } else {
          store.dispatch(hydrateSettings(persistedSettings));
        }
      }
    } catch {
      // Non-fatal: continue cleanly with in-memory defaults
    } finally {
      if (isActive) {
        const postHydrate = store.getState();
        lastProjectsRef = postHydrate.projects.items;
        lastSettingsRef = postHydrate.settings;
        isHydrated = true;
        storeHydratedFlag = true;

        // Immediately persist any mutations that occurred before hydration finished
        if (dirtySettingsBeforeHydration) {
          dirtySettingsBeforeHydration = false;
          writeStorageJson(SETTINGS_STORAGE_KEY, postHydrate.settings);
        }
        if (
          dirtyProjectsBeforeHydration &&
          postHydrate.settings.preferences.autoSaveEnabled
        ) {
          dirtyProjectsBeforeHydration = false;
          writeStorageJson(PROJECTS_STORAGE_KEY, postHydrate.projects.items);
        }
      }
    }
  })();

  activeHydrationPromise = hydrationPromise;

  const unsubscribe = store.subscribe(() => {
    if (!isActive) {
      return;
    }
    const state = store.getState();

    if (!isHydrated) {
      if (state.settings !== lastSettingsRef) {
        dirtySettingsBeforeHydration = true;
        if (state.settings.profile !== initialProfileRef) {
          dirtyProfileBeforeHydration = true;
        }
        if (state.settings.preferences !== initialPrefsRef) {
          dirtyPrefsBeforeHydration = true;
        }
        if (state.settings.downloadHistory !== initialHistoryRef) {
          dirtyHistoryBeforeHydration = true;
        }
        lastSettingsRef = state.settings;
      }
      if (state.projects.items !== lastProjectsRef) {
        dirtyProjectsBeforeHydration = true;
        lastProjectsRef = state.projects.items;
      }
      return;
    }

    // Persist user settings, profile fields & onboarding state immediately so
    // restarting the app right after saving never loses user edits.
    if (state.settings !== lastSettingsRef) {
      lastSettingsRef = state.settings;
      writeStorageJson(SETTINGS_STORAGE_KEY, state.settings);
    }

    if (
      state.projects.items !== lastProjectsRef &&
      state.settings.preferences.autoSaveEnabled
    ) {
      lastProjectsRef = state.projects.items;
      pendingProjectsSnapshot = state.projects.items;
      if (projectsTimer) {
        clearTimeout(projectsTimer);
      }
      projectsTimer = setTimeout(() => {
        if (isActive) {
          flushProjectsNow();
        }
      }, PROJECTS_DEBOUNCE_MS);
    }
  });

  // Flush any pending project writes whenever the app moves to background/inactive
  const appStateSub =
    typeof AppState?.addEventListener === 'function'
      ? AppState.addEventListener('change', (nextState: AppStateStatus) => {
          if (nextState === 'background' || nextState === 'inactive') {
            flushProjectsNow();
          }
        })
      : null;

  return () => {
    flushProjectsNow();
    if (dirtySettingsBeforeHydration) {
      dirtySettingsBeforeHydration = false;
      writeStorageJson(SETTINGS_STORAGE_KEY, store.getState().settings);
    }
    if (
      dirtyProjectsBeforeHydration &&
      store.getState().settings.preferences.autoSaveEnabled
    ) {
      dirtyProjectsBeforeHydration = false;
      writeStorageJson(PROJECTS_STORAGE_KEY, store.getState().projects.items);
    }
    isActive = false;
    unsubscribe();
    appStateSub?.remove();
    if (activeHydrationPromise === hydrationPromise) {
      activeHydrationPromise = null;
    }
  };
}

export { PROJECTS_STORAGE_KEY, SETTINGS_STORAGE_KEY };
