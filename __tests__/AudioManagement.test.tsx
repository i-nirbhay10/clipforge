import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { EditorScreen } from '../src/screens/EditorScreen';
import {
  addAudioTrackClip,
  createProjectFromMedia,
  DEFAULT_AUDIO_TRACK_VOLUME,
  deleteClip,
  MAX_TRACK_VOLUME,
  projectsReducer,
  setAllVideoAudioMuted,
  setAllVideoAudioVolume,
  splitClipAtPlayhead,
  syncAllTrackVolumes,
  trimClip,
  undoTimeline,
  updateAudioClipSettings,
} from '../src/store/slices/projectsSlice';

describe('Independent Original & Added Audio Management', () => {
  it('manages original video audio and multiple added audio layers independently without cross-track side effects', () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Audio Isolation Check',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/101',
            displayName: 'vlog_main.mp4',
            mediaType: 'video',
            durationMs: 12_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/vlog.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;

    // 1. Add two layered audio tracks (Layer 0 music + Layer 1 SFX)
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Midnight Pulse',
        startMs: 0,
        durationMs: 10_000,
        sourceUri: 'file:///cache/midnight_pulse.wav',
        layerIndex: 0,
      }),
    );
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Cinema Whoosh',
        startMs: 2_000,
        durationMs: 1_500,
        sourceUri: 'file:///cache/whoosh.wav',
        layerIndex: 1,
      }),
    );

    const getProject = () => store.getState().projects.items[0]!;
    const getAudioClips = () =>
      getProject()
        .timeline.tracks.filter(t => t.type === 'audio')
        .flatMap(t => t.clips);
    const getVideoClip = () =>
      getProject().timeline.tracks.find(t => t.type === 'video')?.clips[0]!;

    expect(getAudioClips()).toHaveLength(2);
    expect(getVideoClip().isMuted).toBe(false);
    expect(getVideoClip().volume).toBe(1);
    // By default, newly added audio tracks match the maximum video track volume (1.5 / 150%)
    expect(DEFAULT_AUDIO_TRACK_VOLUME).toBe(MAX_TRACK_VOLUME);
    expect(getAudioClips().every(c => c.volume === MAX_TRACK_VOLUME)).toBe(true);

    // 2. Mute & adjust original video audio -> added audio tracks stay unaffected
    store.dispatch(setAllVideoAudioMuted({ projectId, muted: true }));
    expect(getVideoClip().isMuted).toBe(true);
    expect(getAudioClips().every(c => !c.isMuted)).toBe(true);

    // Unmuting / adjusting original volume restores original audio immediately
    store.dispatch(setAllVideoAudioVolume({ projectId, volume: 0.65 }));
    expect(getVideoClip().isMuted).toBe(false);
    expect(getVideoClip().volume).toBe(0.65);

    // 3. Edit music track independently (volume, fades, trim, split)
    const musicClip = getAudioClips().find(c => c.displayName === 'Midnight Pulse')!;
    const sfxClip = getAudioClips().find(c => c.displayName === 'Cinema Whoosh')!;

    store.dispatch(
      updateAudioClipSettings({
        projectId,
        clipId: musicClip.id,
        volume: 1.25,
        fadeInMs: 1000,
        fadeOutMs: 1500,
      }),
    );
    store.dispatch(
      trimClip({
        projectId,
        clipId: musicClip.id,
        edge: 'end',
        deltaMs: -2000,
      }),
    );
    store.dispatch(
      splitClipAtPlayhead({
        projectId,
        clipId: musicClip.id,
        playheadMs: 4000,
      }),
    );

    expect(getAudioClips()).toHaveLength(3);
    expect(getVideoClip().volume).toBe(0.65);
    expect(getVideoClip().timelineDurationMs).toBe(12_000);

    // 4. Delete secondary layer SFX clip -> prunes empty secondary audio track, preserves video & music!
    store.dispatch(deleteClip({ projectId, clipId: sfxClip.id }));
    expect(getAudioClips()).toHaveLength(2);
    expect(
      getProject().timeline.tracks.filter(t => t.type === 'audio'),
    ).toHaveLength(1);
    expect(getVideoClip().id).toBeDefined();
    expect(getVideoClip().volume).toBe(0.65);

    // 5. Undo restores the removed SFX layer cleanly
    store.dispatch(undoTimeline({ projectId }));
    expect(getAudioClips()).toHaveLength(3);

    // 6. syncAllTrackVolumes synchronizes both video and audio tracks together
    store.dispatch(syncAllTrackVolumes({ projectId, volume: 1.2 }));
    expect(getVideoClip().volume).toBe(1.2);
    expect(getAudioClips().every(c => c.volume === 1.2)).toBe(true);
  });

  it('supports instant 1-tap quick trending music add directly inside Editor Audio & Mix modal with 1-step Undo', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Quick Music Flow',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/303',
            displayName: 'sunset_drive.mp4',
            mediaType: 'video',
            durationMs: 11_000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-QuickMusic-1',
      name: 'Editor',
      params: { projectId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <EditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Open Audio & Mix modal
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
    });

    // Quick Trending strip is immediately available without leaving Editor
    expect(root.findByProps({ testID: 'audio-quick-picks' })).toBeDefined();

    // 1-tap Add inserts the track immediately, fitted to the 11s video duration
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'quick-music-add-mus_midnight_pulse' })
        .props.onPress();
    });

    const addedClips =
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [];
    expect(addedClips).toHaveLength(1);
    expect(addedClips[0]?.displayName).toBe('Midnight Pulse');
    expect(addedClips[0]?.timelineDurationMs).toBe(11_000);
    expect(store.getState().projects.items[0]!.durationMs).toBe(11_000);
    expect(
      root.findByProps({ testID: 'editor-audio-added-toast' }),
    ).toBeDefined();

    // Front remove options are visible: Quick Trending remove button + timeline front audio rail delete (not in top bar)
    expect(
      root.findByProps({ testID: 'quick-music-remove-mus_midnight_pulse' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'timeline-audio-delete' }),
    ).toBeDefined();
    expect(
      root.findAllByProps({ testID: 'timeline-quick-delete' }),
    ).toHaveLength(0);

    // 1-tap remove via front audio rail deletes the audio clip without touching the video track
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-audio-delete' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [],
    ).toHaveLength(0);
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.clips,
    ).toHaveLength(1);

    // Undo restores the audio track, then 1-tap remove directly from Quick Trending card removes it again
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-audio-removed-undo' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [],
    ).toHaveLength(1);
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'quick-music-remove-mus_midnight_pulse' })
        .props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')
        ?.clips ?? [],
    ).toHaveLength(0);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('exposes independent Original Audio and Added Audio controls with per-track deletion and Undo toast in EditorScreen', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Editor Audio Mix UI',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/202',
            displayName: 'street_clip.mp4',
            mediaType: 'video',
            durationMs: 10_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/street.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Velvet Bounce',
        startMs: 500,
        durationMs: 8000,
        sourceUri: 'file:///cache/velvet_bounce.wav',
      }),
    );

    const addedClipId = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
      .clips[0]!.id;

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-Audio-1',
      name: 'Editor',
      params: { projectId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <EditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Open Audio & Mix panel
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
    });

    // Original audio section is removed from Audio & Mix modal; Added Audio section & Vol Sync toggle render cleanly
    expect(
      root.findAllByProps({ testID: 'audio-original-section' }),
    ).toHaveLength(0);
    expect(root.findByProps({ testID: 'audio-added-section' })).toBeDefined();
    expect(
      root.findByProps({ testID: 'audio-volume-sync-toggle' }).props
        .accessibilityState.checked,
    ).toBe(true);
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.volume,
    ).toBe(MAX_TRACK_VOLUME);

    // Changing added audio volume while Vol Synced updates BOTH video and audio tracks
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'added-audio-volume-slider' })
        .props.onChange(1.25);
    });
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.clips[0]!.volume,
    ).toBe(1.25);
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.volume,
    ).toBe(1.25);

    // Mute original video audio via timeline video track control -> added audio stays unmuted
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-video-mute-toggle' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.clips[0]!.isMuted,
    ).toBe(true);
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.isMuted,
    ).toBe(false);

    // Mute added audio track independently
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `editor-audio-mute-${addedClipId}` })
        .props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.isMuted,
    ).toBe(true);

    // Delete added audio track -> original video remains intact & Undo toast appears
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `editor-audio-delete-${addedClipId}` })
        .props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips,
    ).toHaveLength(0);
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.clips,
    ).toHaveLength(1);
    expect(
      root.findByProps({ testID: 'editor-audio-removed-toast' }),
    ).toBeDefined();

    // Undo restores the removed audio clip
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-audio-removed-undo' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips,
    ).toHaveLength(1);

    // Distinct AudioMixPanel tiles route to exact AudioEditor initialMode (music, sfx, voiceover)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-open-studio' }).props.onPress();
    });
    expect((navigation as unknown as { navigate: jest.Mock }).navigate).toHaveBeenLastCalledWith(
      'AudioEditor',
      { projectId, initialMode: 'music' },
    );

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-open-sfx' }).props.onPress();
    });
    expect((navigation as unknown as { navigate: jest.Mock }).navigate).toHaveBeenLastCalledWith(
      'AudioEditor',
      { projectId, initialMode: 'sfx' },
    );

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-audio' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'audio-open-voiceover' }).props.onPress();
    });
    expect((navigation as unknown as { navigate: jest.Mock }).navigate).toHaveBeenLastCalledWith(
      'AudioEditor',
      { projectId, initialMode: 'voiceover' },
    );

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
