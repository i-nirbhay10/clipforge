import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { AudioEditorScreen } from '../src/screens/AudioEditorScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora AudioEditorScreen', () => {
  it('supports music categories, search, adding audio, volume, fades, trimming, sync, and video audio extraction', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Travel Montage',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/44',
            displayName: 'kyoto_train.mp4',
            mediaType: 'video',
            durationMs: 12_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/kyoto.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const videoClipId = created.payload.timeline.tracks[0]?.clips[0]?.id!;
    const navigation = { goBack: jest.fn() } as never;
    const route = {
      key: 'AudioEditor-1',
      name: 'AudioEditor',
      params: { projectId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <AudioEditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Verify all source controls and required categories exist
    expect(root.findByProps({ testID: 'audio-source-music' })).toBeDefined();
    expect(root.findByProps({ testID: 'audio-source-sfx' })).toBeDefined();
    expect(root.findByProps({ testID: 'audio-source-extract' })).toBeDefined();
    expect(root.findByProps({ testID: 'audio-source-voiceover' })).toBeDefined();
    expect(root.findByProps({ testID: 'audio-import-local' })).toBeDefined();
    expect(root.findByProps({ testID: 'audio-search-input' })).toBeDefined();

    for (const category of [
      'Trending',
      'Cinematic',
      'Vlog',
      'Travel',
      'Gaming',
      'Emotional',
    ]) {
      expect(
        root.findByProps({ testID: `audio-category-${category}` }),
      ).toBeDefined();
    }

    // Add a Trending music track onto Track A1
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'audio-use-track-mus_midnight_pulse' })
        .props.onPress();
    });

    let audioTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio');
    expect(audioTrack?.clips).toHaveLength(1);

    // Adjust Volume (75%), Fade In (1.0s), Fade Out (2.0s), Sync (+500ms)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-vol-75' }).props.onPress();
      root.findByProps({ testID: 'audio-fadein-1000' }).props.onPress();
      root.findByProps({ testID: 'audio-fadeout-2000' }).props.onPress();
      root.findByProps({ testID: 'audio-sync-plus-500' }).props.onPress();
    });

    audioTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio');
    const addedClip = audioTrack?.clips[0];
    expect(addedClip?.volume).toBe(0.75);
    expect(addedClip?.fadeInMs).toBe(1000);
    expect(addedClip?.fadeOutMs).toBe(2000);
    expect(addedClip?.timelineStartMs).toBe(500);

    // Switch to Extract Audio and extract from the video clip
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-source-extract' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `extract-audio-clip-${videoClipId}` })
        .props.onPress();
    });

    audioTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio');
    const videoTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'video');
    expect(audioTrack?.clips).toHaveLength(2);
    expect(videoTrack?.clips[0]?.isMuted).toBe(true);

    // Switch to Voiceover tab cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-source-voiceover' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'voiceover-panel' })).toBeDefined();

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('supports trending categories, licensing modal, audio portion selection, speed, split, and muting original video audio', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Trending Reel',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/99',
            displayName: 'city_walk.mp4',
            mediaType: 'video',
            durationMs: 14_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/city.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const navigation = { goBack: jest.fn() } as never;
    const route = {
      key: 'AudioEditor-2',
      name: 'AudioEditor',
      params: { projectId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <AudioEditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Verify Trending Audio spotlight renders featured tracks once (not duplicated in the vertical list)
    expect(root.findByProps({ testID: 'audio-trending-spotlight' })).toBeDefined();
    expect(
      root.findByProps({ testID: 'trending-preview-mus_midnight_pulse' }),
    ).toBeDefined();
    expect(
      root.findAllByProps({ testID: 'audio-preview-track-mus_midnight_pulse' }),
    ).toHaveLength(0);
    for (const category of ['Viral', 'Recommended', 'Instrumental', 'Background']) {
      expect(
        root.findByProps({ testID: `audio-category-${category}` }),
      ).toBeDefined();
    }

    // Open & close License modal for a trending track
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'audio-license-badge-mus_midnight_pulse' })
        .props.onPress();
    });
    expect(root.findByProps({ testID: 'audio-license-modal' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-license-close' }).props.onPress();
    });

    // Open Portion Selector, tap Fit Video, & add the cut to the timeline
    await ReactTestRenderer.act(async () => {
      root
        .findByProps({ testID: 'audio-cut-track-mus_midnight_pulse' })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: 'audio-preview-portion-sheet' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'audio-portion-fit-video' }),
    ).toBeDefined();
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'audio-preview-add-selection' })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: 'audio-studio-back-to-editor' }),
    ).toBeDefined();

    let audioClips =
      store
        .getState()
        .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [];
    expect(audioClips).toHaveLength(1);
    expect(audioClips[0]?.sourceStartMs).toBe(6000);

    // Adjust audio speed to 1.5x & split audio clip
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-speed-toggle' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-speed-150' }).props.onPress();
    });
    audioClips =
      store
        .getState()
        .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [];
    expect(audioClips[0]?.playbackSpeed).toBe(1.5);

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-split-clip' }).props.onPress();
    });
    audioClips =
      store
        .getState()
        .projects.items[0]?.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [];
    expect(audioClips).toHaveLength(2);

    // Mute original video audio in 1 tap
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'audio-mute-original-video' })
        .props.onPress();
    });
    const videoClips =
      store
        .getState()
        .projects.items[0]?.timeline.tracks.find(t => t.type === 'video')
        ?.clips ?? [];
    expect(videoClips[0]?.isMuted).toBe(true);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('respects initialMode route param and stops active preview when switching tabs', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Voiceover Session',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/77',
            displayName: 'clip.mp4',
            mediaType: 'video',
            durationMs: 9_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/clip.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const navigation = { goBack: jest.fn() } as never;
    const route = {
      key: 'AudioEditor-3',
      name: 'AudioEditor',
      params: { projectId, initialMode: 'voiceover' as const },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <AudioEditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    // Opens directly onto Voiceover panel when initialMode is 'voiceover'
    expect(root.findByProps({ testID: 'voiceover-panel' })).toBeDefined();

    // Switch to Music, open preview portion sheet, then switch back to Extract -> preview closes cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-source-music' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root
        .findByProps({ testID: 'audio-cut-track-mus_midnight_pulse' })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: 'audio-preview-portion-sheet' }),
    ).toBeDefined();

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-source-extract' }).props.onPress();
    });
    expect(
      root.findAllByProps({ testID: 'audio-preview-portion-sheet' }),
    ).toHaveLength(0);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
