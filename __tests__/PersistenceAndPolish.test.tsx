import React from 'react';
import { NativeModules, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { configureStore } from '@reduxjs/toolkit';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import {
  hydrateStoreFromDisk,
  initializeStorePersistence,
  PROJECTS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  waitForStoreHydration,
} from '../src/database/localStorePersistence';
import { EditorPreviewArea } from '../src/features/editor/components/EditorPreviewArea';
import {
  createProject,
  hydrateProjects,
  projectsReducer,
} from '../src/store/slices/projectsSlice';
import {
  hydrateSettings,
  setAppLanguage,
  setAutoSaveEnabled,
  setDefaultExportResolution,
  setOnboardingCompleted,
  setThemeMode,
  settingsReducer,
  updateUserProfile,
} from '../src/store/slices/settingsSlice';
import { createEmptyProject } from '../src/utils';
import type { TimelineClip } from '../src/types';

function makeTestStore() {
  return configureStore({
    reducer: {
      projects: projectsReducer,
      settings: settingsReducer,
    },
  });
}

describe('Offline Persistence, Error Boundary & Preview Parity', () => {
  const originalStorage = NativeModules.CliporaStorage;

  afterEach(() => {
    NativeModules.CliporaStorage = originalStorage;
    jest.useRealTimers();
  });

  test('hydrateProjects merges persisted projects without clobbering active session items', () => {
    const store = makeTestStore();
    store.dispatch(createProject({ name: 'In-Memory Draft' }));
    const diskProject = createEmptyProject({ name: 'Disk Project' });

    store.dispatch(hydrateProjects([diskProject]));

    const names = store.getState().projects.items.map(p => p.name);
    expect(names).toEqual(['In-Memory Draft', 'Disk Project']);
    expect(store.getState().projects.historyByProjectId[diskProject.id]).toEqual({
      past: [],
      future: [],
    });
  });

  test('hydrateStoreFromDisk restores projects and settings from CliporaStorage', async () => {
    const diskProject = createEmptyProject({ name: 'Restored Cut' });
    const mockRead = jest.fn(async (key: string) => {
      if (key === PROJECTS_STORAGE_KEY) {
        return JSON.stringify([diskProject]);
      }
      if (key === SETTINGS_STORAGE_KEY) {
        return JSON.stringify({
          profile: { username: 'Aria Vance', email: 'aria@clipora.io' },
          preferences: { defaultExportResolution: '4K', defaultFrameRate: 60 },
        });
      }
      return null;
    });
    const mockWrite = jest.fn(async () => true);

    NativeModules.CliporaStorage = {
      readItem: mockRead,
      writeItem: mockWrite,
      removeItem: jest.fn(async () => true),
    };

    const store = makeTestStore();
    await hydrateStoreFromDisk(store);

    expect(store.getState().projects.items).toHaveLength(1);
    expect(store.getState().projects.items[0]?.name).toBe('Restored Cut');
    expect(store.getState().settings.profile.username).toBe('Aria Vance');
    expect(store.getState().settings.preferences.defaultExportResolution).toBe(
      '4K',
    );
    expect(store.getState().settings.preferences.defaultFrameRate).toBe(60);
  });

  test('initializeStorePersistence debounces writes and honors autoSaveEnabled', async () => {
    jest.useFakeTimers();
    const mockRead = jest.fn(async () => null);
    const mockWrite = jest.fn(async () => true);

    NativeModules.CliporaStorage = {
      readItem: mockRead,
      writeItem: mockWrite,
      removeItem: jest.fn(async () => true),
    };

    const store = makeTestStore();
    const cleanup = initializeStorePersistence(store);

    // Flush hydration Promise.all + finally microtask queue
    await jest.advanceTimersByTimeAsync(0);

    store.dispatch(createProject({ name: 'Auto-Saved Cut' }));
    jest.advanceTimersByTime(1100);

    expect(mockWrite).toHaveBeenCalledWith(
      PROJECTS_STORAGE_KEY,
      expect.stringContaining('Auto-Saved Cut'),
    );

    mockWrite.mockClear();
    store.dispatch(setAutoSaveEnabled(false));
    store.dispatch(createProject({ name: 'Unsaved Draft' }));
    store.dispatch(updateUserProfile({ username: 'Studio Pro' }));
    jest.advanceTimersByTime(1100);

    // Settings still persist, while project auto-save is paused
    expect(mockWrite).toHaveBeenCalledWith(
      SETTINGS_STORAGE_KEY,
      expect.stringContaining('Studio Pro'),
    );
    expect(mockWrite).not.toHaveBeenCalledWith(
      PROJECTS_STORAGE_KEY,
      expect.anything(),
    );

    cleanup();
  });

  test('hydrateSettings safely merges partial preferences', () => {
    const store = makeTestStore();
    store.dispatch(
      hydrateSettings({
        preferences: {
          themeMode: 'light',
          defaultExportResolution: '720p',
          defaultFrameRate: 24,
          autoSaveEnabled: false,
          autoSaveIntervalSec: 120,
          language: 'Japanese',
        },
      }),
    );

    expect(store.getState().settings.preferences.language).toBe('Japanese');
    expect(store.getState().settings.preferences.autoSaveEnabled).toBe(false);
  });

  test('persists onboarding status, profile fields, preferences, and projects immediately across simulated app restart', async () => {
    const disk = new Map<string, string>();
    NativeModules.CliporaStorage = {
      readItem: jest.fn(async (key: string) => disk.get(key) ?? null),
      writeItem: jest.fn(async (key: string, value: string) => {
        disk.set(key, value);
        return true;
      }),
      removeItem: jest.fn(async (key: string) => {
        disk.delete(key);
        return true;
      }),
    };

    // Session 1: complete onboarding, edit profile & preferences, create a project, then exit immediately
    const session1Store = makeTestStore();
    const cleanup1 = initializeStorePersistence(session1Store);
    await Promise.resolve();
    await Promise.resolve();

    session1Store.dispatch(setOnboardingCompleted(true));
    session1Store.dispatch(
      updateUserProfile({
        username: 'Nirbhay Studio',
        email: 'nirbhay@clipforge.dev',
        avatarAccent: '#D97706',
      }),
    );
    session1Store.dispatch(setThemeMode('dark'));
    session1Store.dispatch(setDefaultExportResolution('4K'));
    session1Store.dispatch(setAppLanguage('Hindi'));
    session1Store.dispatch(createProject({ name: 'Saved Reel Cut' }));

    // Immediate exit (flushes pending project write without waiting for debounce timer)
    cleanup1();

    // Session 2: cold restart with a fresh Redux store restores every field from disk
    const session2Store = makeTestStore();
    const cleanup2 = initializeStorePersistence(session2Store);
    await waitForStoreHydration();

    const restored = session2Store.getState();
    expect(restored.settings.hasCompletedOnboarding).toBe(true);
    expect(restored.settings.profile.username).toBe('Nirbhay Studio');
    expect(restored.settings.profile.email).toBe('nirbhay@clipforge.dev');
    expect(restored.settings.profile.avatarAccent).toBe('#D97706');
    expect(restored.settings.preferences.themeMode).toBe('dark');
    expect(restored.settings.preferences.defaultExportResolution).toBe('4K');
    expect(restored.settings.preferences.language).toBe('Hindi');
    expect(restored.projects.items.map(p => p.name)).toContain('Saved Reel Cut');

    cleanup2();
  });

  test('changing onboarding before disk hydration settles never overwrites saved profile or preferences with defaults', async () => {
    let resolveSettingsRead!: (value: string | null) => void;
    const savedSettings = JSON.stringify({
      hasCompletedOnboarding: false,
      profile: {
        username: 'Saved Creator',
        email: 'saved@clipforge.dev',
        avatarAccent: '#0F766E',
      },
      preferences: {
        themeMode: 'dark',
        defaultExportResolution: '4K',
        defaultFrameRate: 60,
        autoSaveEnabled: true,
        autoSaveIntervalSec: 30,
        language: 'Japanese',
      },
      downloadHistory: [],
    });

    NativeModules.CliporaStorage = {
      readItem: jest.fn((key: string) => {
        if (key === SETTINGS_STORAGE_KEY) {
          return new Promise<string | null>(resolve => {
            resolveSettingsRead = resolve;
          });
        }
        return Promise.resolve(null);
      }),
      writeItem: jest.fn(async () => true),
      removeItem: jest.fn(async () => true),
    };

    const store = makeTestStore();
    const cleanup = initializeStorePersistence(store);

    // Mutate only onboarding before disk hydration settles
    store.dispatch(setOnboardingCompleted(true));
    resolveSettingsRead(savedSettings);
    await waitForStoreHydration();

    const state = store.getState().settings;
    expect(state.hasCompletedOnboarding).toBe(true);
    expect(state.profile.username).toBe('Saved Creator');
    expect(state.profile.email).toBe('saved@clipforge.dev');
    expect(state.preferences.themeMode).toBe('dark');
    expect(state.preferences.defaultExportResolution).toBe('4K');
    expect(state.preferences.language).toBe('Japanese');

    cleanup();
  });

  test('AppErrorBoundary catches render errors and recovers on retry', () => {
    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    let shouldThrow = true;
    function UnstableChild() {
      if (shouldThrow) {
        throw new Error('Synthetic GPU error');
      }
      return <Text testID="recovered-child">Recovered</Text>;
    }

    let renderer: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <AppErrorBoundary>
          <UnstableChild />
        </AppErrorBoundary>,
      );
    });

    expect(
      renderer!.root.findByProps({ testID: 'app-error-boundary' }),
    ).toBeTruthy();

    shouldThrow = false;
    const retryBtn = renderer!.root.findByProps({
      testID: 'error-boundary-retry-button',
    });
    act(() => {
      retryBtn.props.onPress();
    });

    expect(
      renderer!.root.findByProps({ testID: 'recovered-child' }).props.children,
    ).toBe('Recovered');

    consoleSpy.mockRestore();
  });

  test('EditorPreviewArea renders studio filters, visual effects, and rich text overlays', () => {
    const videoClip: TimelineClip = {
      id: 'clip_v1',
      trackId: 'track_v1',
      type: 'video',
      mediaSourceUri: 'content://media/external/video/media/101',
      thumbnailUri: 'file:///cache/thumb_101.jpg',
      displayName: 'CityNight.mp4',
      timelineStartMs: 0,
      timelineDurationMs: 5000,
      sourceStartMs: 0,
      sourceEndMs: 5000,
      playbackSpeed: 1,
      volume: 1,
      isMuted: false,
      fadeInMs: 0,
      fadeOutMs: 0,
      opacity: 1,
      transform: { position: { x: 0, y: 0 }, scale: 1, rotationDeg: 90 },
      effects: [
        { id: 'ef1', type: 'filter:cinematic_teal', intensity: 0.9, params: {} },
        { id: 'ef2', type: 'effect:glitch', intensity: 0.7, params: {} },
      ],
      transitionIn: null,
      transitionOut: null,
      textStyle: null,
      keyframes: [],
    };

    const styledTextClip: TimelineClip = {
      id: 'clip_t1',
      trackId: 'track_t1',
      type: 'text',
      mediaSourceUri: null,
      thumbnailUri: null,
      displayName: 'Midnight Title',
      timelineStartMs: 0,
      timelineDurationMs: 3000,
      sourceStartMs: 0,
      sourceEndMs: 3000,
      playbackSpeed: 1,
      volume: 1,
      isMuted: true,
      fadeInMs: 0,
      fadeOutMs: 0,
      opacity: 1,
      transform: { position: { x: 0.1, y: -0.2 }, scale: 1, rotationDeg: 12 },
      effects: [],
      transitionIn: null,
      transitionOut: null,
      keyframes: [],
      textStyle: {
        content: 'MIDNIGHT VIBES',
        fontFamily: 'serif',
        fontSize: 28,
        color: '#FDE047',
        backgroundColor: 'rgba(11, 11, 20, 0.85)',
        strokeColor: '#000000',
        strokeWidth: 2,
        alignment: 'left',
        isBold: true,
        isItalic: true,
        animation: 'pop',
      },
    };

    let renderer: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <EditorPreviewArea
          aspectRatio="9:16"
          activeVideoClip={videoClip}
          activeOverlays={[styledTextClip]}
          playheadMs={1200}
          totalDurationMs={5000}
          isPlaying={false}
          isFullscreen={false}
          onTogglePlay={jest.fn()}
          onToggleFullscreen={jest.fn()}
          onAddMedia={jest.fn()}
        />,
      );
    });

    const textNodes = renderer!.root.findAllByType(Text);
    const titleNode = textNodes.find(n => n.props.children === 'MIDNIGHT VIBES');
    expect(titleNode).toBeTruthy();
  });
});
