import { NativeModules } from 'react-native';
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

type IdleCallbackFn = (
  callback: () => void,
  options?: { timeout?: number },
) => number;

const PROJECTS_STORAGE_KEY = 'clipora_projects_v1';
const SETTINGS_STORAGE_KEY = 'clipora_settings_v1';
const PERSIST_DEBOUNCE_MS = 1000;

function runWhenIdle(task: () => void) {
  const idleFn = (globalThis as { requestIdleCallback?: IdleCallbackFn })
    .requestIdleCallback;
  if (typeof idleFn === 'function') {
    idleFn(task, { timeout: 500 });
  } else {
    task();
  }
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
 * Hydrates persisted local projects & settings from app-private Android storage
 * and subscribes to future Redux updates with debounced atomic disk writes.
 * Returns a cleanup function that cancels pending timers and unsubscribes.
 */
export function initializeStorePersistence(
  store: EnhancedStore<RootState>,
): () => void {
  let isActive = true;
  let isHydrated = false;
  let lastProjectsRef = store.getState().projects.items;
  let lastSettingsRef = store.getState().settings;
  let projectsTimer: ReturnType<typeof setTimeout> | null = null;
  let settingsTimer: ReturnType<typeof setTimeout> | null = null;

  hydrateStoreFromDisk(store)
    .catch(() => {
      // Non-fatal: continue cleanly with in-memory defaults
    })
    .finally(() => {
      if (!isActive) {
        return;
      }
      lastProjectsRef = store.getState().projects.items;
      lastSettingsRef = store.getState().settings;
      isHydrated = true;
    });

  const unsubscribe = store.subscribe(() => {
    if (!isHydrated || !isActive) {
      return;
    }
    const state = store.getState();

    if (
      state.projects.items !== lastProjectsRef &&
      state.settings.preferences.autoSaveEnabled
    ) {
      lastProjectsRef = state.projects.items;
      if (projectsTimer) {
        clearTimeout(projectsTimer);
      }
      const snapshot = state.projects.items;
      projectsTimer = setTimeout(() => {
        runWhenIdle(() => {
          if (isActive) {
            writeStorageJson(PROJECTS_STORAGE_KEY, snapshot);
          }
        });
      }, PERSIST_DEBOUNCE_MS);
    }

    if (state.settings !== lastSettingsRef) {
      lastSettingsRef = state.settings;
      if (settingsTimer) {
        clearTimeout(settingsTimer);
      }
      const snapshot = state.settings;
      settingsTimer = setTimeout(() => {
        runWhenIdle(() => {
          if (isActive) {
            writeStorageJson(SETTINGS_STORAGE_KEY, snapshot);
          }
        });
      }, PERSIST_DEBOUNCE_MS);
    }
  });

  return () => {
    isActive = false;
    unsubscribe();
    if (projectsTimer) {
      clearTimeout(projectsTimer);
    }
    if (settingsTimer) {
      clearTimeout(settingsTimer);
    }
  };
}

export { PROJECTS_STORAGE_KEY, SETTINGS_STORAGE_KEY };
