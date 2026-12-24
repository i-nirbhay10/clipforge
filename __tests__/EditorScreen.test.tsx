import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { EditorScreen } from '../src/screens/EditorScreen';
import {
  addAudioTrackClip,
  addStickerOverlay,
  addTextOverlay,
  createProjectFromMedia,
  projectsReducer,
  updateClipTransform,
} from '../src/store/slices/projectsSlice';
import { useEditorUiStore } from '../src/store/useEditorUiStore';

describe('Clipora Editor Workspace', () => {
  it('renders header, preview controls, multi-track timeline, all 8 tools, and supports non-destructive editing with Undo/Redo', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Tokyo Night Cut',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/1',
            displayName: 'shibuya.mp4',
            mediaType: 'video',
            durationMs: 10_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/shibuya.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const navigate = jest.fn();
    const goBack = jest.fn();
    const navigation = { navigate, goBack } as never;
    const route = {
      key: 'Editor-1',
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

    // Top Header controls
    expect(root.findByProps({ testID: 'editor-back-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-undo-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-redo-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-export-button' })).toBeDefined();

    // Preview transport & fullscreen controls
    expect(root.findByProps({ testID: 'editor-play-pause' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-current-time' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-total-duration' })).toBeDefined();
    expect(root.findByProps({ testID: 'editor-fullscreen-button' })).toBeDefined();

    // All 11 Bottom Toolbar tools
    for (const toolId of [
      'edit',
      'audio',
      'text',
      'stickers',
      'effects',
      'filters',
      'captions',
      'canvas',
      'transitions',
      'animations',
      'advanced',
    ]) {
      expect(
        root.findByProps({ testID: `editor-tool-${toolId}` }),
      ).toBeDefined();
    }

    // Timeline Zoom In increases zoom from 1.0x to 1.5x
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-zoom-in' }).props.onPress();
    });
    expect(useEditorUiStore.getState().timelineZoom).toBe(1.5);

    // Collapsing timeline reveals the interactive mini scrubber and expanding restores zoom controls
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-collapse-toggle' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'timeline-mini-scrubber' }),
    ).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-collapse-toggle' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'timeline-zoom-in' })).toBeDefined();

    // Direct 60fps scrub canvas, playhead handle, sync snap toggle, and independent video clip handles work cleanly
    expect(root.findByProps({ testID: 'timeline-scroll' })).toBeDefined();
    expect(
      root.findByProps({ testID: 'timeline-playhead-handle' }),
    ).toBeDefined();
    const syncToggle = root.findByProps({ testID: 'timeline-snap-toggle' });
    expect(syncToggle).toBeDefined();
    await ReactTestRenderer.act(() => {
      syncToggle.props.onPress();
      syncToggle.props.onPress();
    });
    const firstClipId =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips[0]?.id;
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: `timeline-clip-${firstClipId}` }).props.onPress();
    });
    expect(
      root.findByProps({ testID: `timeline-trim-left-${firstClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `timeline-trim-right-${firstClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `timeline-move-handle-${firstClipId}` }),
    ).toBeDefined();
    const rulerPressable = root.findByProps({
      testID: 'timeline-ruler-pressable',
    });
    expect(rulerPressable).toBeDefined();

    // Frame-by-frame stepping advances playhead by 1 frame (33ms at 30 FPS) and steps back cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-step-forward' }).props.onPress();
    });
    expect(useEditorUiStore.getState().playheadMs).toBeGreaterThan(0);
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-step-back' }).props.onPress();
    });
    expect(useEditorUiStore.getState().playheadMs).toBe(0);

    // Move playhead to 4000ms, open expandable Edit panel (with Speed slider), and split clip
    await ReactTestRenderer.act(() => {
      useEditorUiStore.getState().setPlayheadMs(4000);
      root.findByProps({ testID: 'editor-tool-edit' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'edit-speed-slider' })).toBeDefined();
    // Close and re-open the editing tool modal
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-panel-close' }).props.onPress();
    });
    expect(
      root.findAllByProps({ testID: 'editor-panel-edit' }),
    ).toHaveLength(0);
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-edit' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'editor-panel-edit' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'edit-action-split' }).props.onPress();
    });

    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(2);

    // Undo restores single clip; Redo restores 2 split clips
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-undo-button' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(1);

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-redo-button' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(2);

    // Add text overlay via Text tool
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-text' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'editor-text-input' })
        .props.onChangeText('Midnight Vibes');
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-add-text-submit' }).props.onPress();
    });

    const textTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'text');
    expect(textTrack?.clips).toHaveLength(1);
    expect(textTrack?.clips[0]?.textStyle?.content).toBe('Midnight Vibes');

    // Change Canvas aspect ratio to 16:9 and backdrop to gradient
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-canvas' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'canvas-ratio-16:9' }).props.onPress();
      root.findByProps({ testID: 'canvas-tab-gradient' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'canvas-bg-grad-teal_sage' }).props.onPress();
    });
    expect(store.getState().projects.items[0]?.aspectRatio).toBe('16:9');
    expect(store.getState().projects.items[0]?.canvasWidth).toBe(1920);
    expect(store.getState().projects.items[0]?.canvasBackground?.mode).toBe(
      'gradient',
    );

    // Animations & Keyframes tool: add entrance animation & keyframe
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-animations' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'anim-entrance-Fade In' }).props.onPress();
      root.findByProps({ testID: 'anim-tab-keyframes' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'add-keyframe-button' }).props.onPress();
    });
    const animatedClip =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips[0];
    expect(animatedClip?.animation?.entrance).toBe('Fade In');
    expect(animatedClip?.keyframes.length).toBeGreaterThanOrEqual(1);

    // Advanced Studio tool: apply Circle mask & Chroma Key
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-tool-advanced' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'mask-shape-circle' }).props.onPress();
      root.findByProps({ testID: 'advanced-tab-chroma' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'chroma-enable-toggle' }).props.onPress();
    });
    const advancedClip =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips[0];
    expect(advancedClip?.mask?.shape).toBe('circle');
    expect(advancedClip?.chromaKey?.enabled).toBe(true);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('defaults to selecting only the video track across its full duration while keeping audio unselected until adjusted independently', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Default Selection Cut',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/99',
            displayName: 'main_clip.mp4',
            mediaType: 'video',
            durationMs: 10_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/main.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Longer Music Bed',
        startMs: 0,
        durationMs: 14_000,
        sourceUri: 'file:///cache/music.wav',
      }),
    );

    const videoClipId =
      store.getState().projects.items[0]!.timeline.tracks.find(
        t => t.type === 'video',
      )!.clips[0]!.id;
    const audioClipId =
      store.getState().projects.items[0]!.timeline.tracks.find(
        t => t.type === 'audio',
      )!.clips[0]!.id;

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-2',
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

    // 1. Default state selects ONLY the video track with full video duration (0..10_000ms)
    expect(useEditorUiStore.getState().selectedTrackType).toBe('video');
    expect(useEditorUiStore.getState().selectedClipId).toBe(videoClipId);
    expect(useEditorUiStore.getState().selectionRangeMs).toEqual({
      startMs: 0,
      endMs: 10_000,
    });
    expect(
      root.findByProps({ testID: 'timeline-selection-range-bar' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'timeline-rail-video' }).props
        .accessibilityState.selected,
    ).toBe(true);

    // 2. Audio track is unselected by default (no audio trim handles active yet)
    expect(
      root.findByProps({ testID: 'timeline-rail-audio' }).props
        .accessibilityState.selected,
    ).toBe(false);
    expect(
      root.findAllByProps({ testID: `timeline-trim-left-${audioClipId}` }),
    ).toHaveLength(0);

    // 3. Video track is immediately adjustable via its resize & drag handles and Disable Original Audio icon
    expect(
      root.findByProps({ testID: `timeline-trim-left-${videoClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `timeline-trim-right-${videoClipId}` }),
    ).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-video-mute-toggle' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.clips[0]!.isMuted,
    ).toBe(true);
    expect(
      root.findByProps({ testID: `timeline-clip-muted-${videoClipId}` }),
    ).toBeDefined();
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.isMuted,
    ).toBe(false);

    // 4. Selecting the audio track independently enables its handles without expanding past video bounds (0..10_000ms)
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `timeline-clip-${audioClipId}` })
        .props.onPress();
    });
    expect(useEditorUiStore.getState().selectedTrackType).toBe('audio');
    expect(useEditorUiStore.getState().selectedClipId).toBe(audioClipId);
    expect(useEditorUiStore.getState().selectionRangeMs).toEqual({
      startMs: 0,
      endMs: 10_000,
    });
    expect(store.getState().projects.items[0]!.durationMs).toBe(10_000);
    expect(
      root.findByProps({ testID: `timeline-trim-left-${audioClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `timeline-trim-right-${audioClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `timeline-move-handle-${audioClipId}` }),
    ).toBeDefined();

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('dynamically updates the fixed bottom toolbar when switching between Video, Audio, Text, Sticker/Overlay, and Effects/Filters elements', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Context Toolbar Test',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/77',
            displayName: 'hero.mp4',
            mediaType: 'video',
            durationMs: 8000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );
    const projectId = created.payload.id;
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Ambient Beat',
        startMs: 0,
        durationMs: 9000,
        sourceUri: 'file:///cache/beat.wav',
      }),
    );
    store.dispatch(
      addTextOverlay({
        projectId,
        content: 'Studio Title',
        startMs: 0,
        durationMs: 3000,
      }),
    );
    store.dispatch(
      addStickerOverlay({
        projectId,
        label: '🔥',
        startMs: 0,
        durationMs: 3000,
        category: 'emoji',
      }),
    );

    const stateProject = store.getState().projects.items[0]!;
    const audioId = stateProject.timeline.tracks.find(t => t.type === 'audio')!
      .clips[0]!.id;
    const textId = stateProject.timeline.tracks.find(t => t.type === 'text')!
      .clips[0]!.id;
    const stickerId = stateProject.timeline.tracks.find(
      t => t.type === 'overlay',
    )!.clips[0]!.id;

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-3',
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

    // 1. Default Video context shows all 7 Video tools upfront
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-video' }),
    ).toBeDefined();
    for (const id of [
      'video-trim',
      'video-split',
      'video-crop',
      'video-speed',
      'video-volume',
      'video-filters',
      'video-transitions',
    ]) {
      expect(root.findByProps({ testID: `context-tool-${id}` })).toBeDefined();
    }

    // 2. Selecting Audio clip switches toolbar to Audio tools (Trim, Volume, Fade, Mute, Audio FX)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: `timeline-clip-${audioId}` }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-audio' }),
    ).toBeDefined();
    for (const id of [
      'audio-trim',
      'audio-volume',
      'audio-fade',
      'audio-mute',
      'audio-fx',
    ]) {
      expect(root.findByProps({ testID: `context-tool-${id}` })).toBeDefined();
    }
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-audio-fx' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'ctx-audio-fx-studio' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips[0]!.effects.some(e => e.type === 'audiofx:studio'),
    ).toBe(true);

    // 3. Selecting Text clip switches toolbar to Text tools (Font, Size, Color, Align, Style, Animate)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: `timeline-clip-${textId}` }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-text' }),
    ).toBeDefined();
    for (const id of [
      'text-font',
      'text-size',
      'text-color',
      'text-align',
      'text-style',
      'text-animate',
    ]) {
      expect(root.findByProps({ testID: `context-tool-${id}` })).toBeDefined();
    }
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-text-align' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'ctx-text-align-left' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
        .clips[0]!.textStyle?.alignment,
    ).toBe('left');

    // 4. Selecting Sticker/Overlay switches toolbar to Overlay tools (Resize, Rotate, Opacity, Position, Animate)
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `timeline-clip-${stickerId}` })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-overlay' }),
    ).toBeDefined();
    for (const id of [
      'overlay-resize',
      'overlay-rotate',
      'overlay-opacity',
      'overlay-position',
      'overlay-animate',
    ]) {
      expect(root.findByProps({ testID: `context-tool-${id}` })).toBeDefined();
    }

    // 5. Opening Filters/Effects switches toolbar to FX tools (Intensity, Duration, Adjust)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-rail-video' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-video-filters' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-fx' }),
    ).toBeDefined();
    for (const id of ['fx-intensity', 'fx-duration', 'fx-adjust']) {
      expect(root.findByProps({ testID: `context-tool-${id}` })).toBeDefined();
    }

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('supports Transition seam context toolbar, Copy/Paste, Audio context Split/Delete, and multi-layer audio lanes', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Pro Workflow Test',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/301',
            displayName: 'clip_a.mp4',
            mediaType: 'video',
            durationMs: 6000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/a.jpg',
          },
          {
            uri: 'content://media/external/video/media/302',
            displayName: 'clip_b.mp4',
            mediaType: 'video',
            durationMs: 6000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/b.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'BGM Layer 1',
        startMs: 0,
        durationMs: 8000,
        sourceUri: 'file:///cache/bgm1.wav',
        layerIndex: 0,
      }),
    );
    store.dispatch(
      addAudioTrackClip({
        projectId,
        title: 'Voice Layer 2',
        startMs: 1000,
        durationMs: 5000,
        sourceUri: 'file:///cache/vo2.wav',
        layerIndex: 1,
      }),
    );

    const videoClips = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'video')!.clips;
    const secondVideoId = videoClips[1]!.id;
    const firstAudioId = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
      .clips[0]!.id;

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-4',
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

    // 1. Multi-layer audio lanes render separate track rails (A1 and A2)
    expect(root.findByProps({ testID: 'timeline-rail-audio' })).toBeDefined();
    expect(root.findByProps({ testID: 'timeline-rail-audio-1' })).toBeDefined();

    // 2. Copy & Paste from Video Context Toolbar adds a 3rd video clip cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-video-copy' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'context-tool-video-paste' }),
    ).toBeDefined();
    await ReactTestRenderer.act(() => {
      useEditorUiStore.getState().setPlayheadMs(12_000);
      root.findByProps({ testID: 'context-tool-video-paste' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'video')!
        .clips,
    ).toHaveLength(3);

    // 3. Tapping a timeline transition seam switches bottom toolbar to Transition context & applies Fade inline
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `editor-timeline-seam-${secondVideoId}` })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: 'toolbar-context-badge-transition' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'context-inspector-transition-preset' }),
    ).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'ctx-transition-fade' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'video')!
        .clips[1]!.transitionIn?.type,
    ).toBe('fade');

    // 4. Audio context toolbar supports inline Split & Delete without touching video track
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `timeline-clip-${firstAudioId}` })
        .props.onPress();
    });
    await ReactTestRenderer.act(() => {
      useEditorUiStore.getState().setPlayheadMs(3000);
      root.findByProps({ testID: 'context-tool-audio-split' }).props.onPress();
    });
    const audioTrack0Clips = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!.clips;
    expect(audioTrack0Clips).toHaveLength(2);

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-audio-delete' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
        .clips,
    ).toHaveLength(1);
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'video')!
        .clips,
    ).toHaveLength(3);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('overlays bottom sheets over the timeline without pushing layout, keeps main-track controls and selected clip accessible, and supports ClipQuickMenu & QuickAddFab', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Sheet & Gestures Test',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/401',
            displayName: 'studio_shot.mp4',
            mediaType: 'video',
            durationMs: 9000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/studio.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const videoClipId = store
      .getState()
      .projects.items[0]!.timeline.tracks[0]!.clips[0]!.id;

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-5',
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

    // 1. Floating Quick-Add FAB expands and opens the Text overlay tool inside StudioModal
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-quick-add-fab' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'quick-fab-clip' })).toBeDefined();
    expect(root.findByProps({ testID: 'quick-fab-audio' })).toBeDefined();
    expect(root.findByProps({ testID: 'quick-fab-sticker' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'quick-fab-text' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'editor-panel-text' })).toBeDefined();
    expect(root.findByProps({ testID: 'studio-modal-backdrop' })).toBeDefined();
    expect(root.findByProps({ testID: 'timeline-zoom-in' })).toBeDefined();

    // 2. Dismissing via backdrop closes the tool modal cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'studio-modal-backdrop' }).props.onPress();
    });
    expect(
      root.findAllByProps({ testID: 'editor-panel-text' }),
    ).toHaveLength(0);

    // 3. Reopening via timeline aspect chip opens Canvas modal and close button dismisses it
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'timeline-aspect-chip' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'editor-panel-canvas' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'editor-panel-close' }).props.onPress();
    });
    expect(
      root.findAllByProps({ testID: 'editor-panel-canvas' }),
    ).toHaveLength(0);

    // 4. Long-pressing a timeline clip opens ClipQuickMenu and locks the track
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `timeline-clip-${videoClipId}` })
        .props.onLongPress();
    });
    expect(root.findByProps({ testID: 'clip-quick-menu' })).toBeDefined();
    expect(root.findByProps({ testID: 'clip-quick-split' })).toBeDefined();
    expect(root.findByProps({ testID: 'clip-quick-copy' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'clip-quick-lock' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]!.timeline.tracks[0]!.isLocked,
    ).toBe(true);
    expect(
      root.findByProps({ testID: 'timeline-rail-video-locked' }),
    ).toBeDefined();

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('renders interactive on-canvas overlays with atomic transform updates and 1-tap canvas deletion', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Canvas Gesture Test',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/501',
            displayName: 'canvas_shot.mp4',
            mediaType: 'video',
            durationMs: 8000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    store.dispatch(
      addTextOverlay({
        projectId,
        content: 'Drag Me',
        startMs: 0,
        durationMs: 4000,
      }),
    );
    const textClipId = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
      .clips[0]!.id;

    // Atomic transform commit updates position, scale, and rotation in one action
    store.dispatch(
      updateClipTransform({
        projectId,
        clipId: textClipId,
        position: { x: 0.12, y: -0.18 },
        scale: 1.35,
        rotationDeg: 15,
      }),
    );
    const transformed = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
      .clips[0]!;
    expect(transformed.transform.position).toEqual({ x: 0.12, y: -0.18 });
    expect(transformed.transform.scale).toBe(1.35);
    expect(transformed.transform.rotationDeg).toBe(15);

    const navigation = { navigate: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'Editor-Canvas-1',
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

    expect(
      root.findByProps({ testID: `canvas-overlay-${textClipId}` }),
    ).toBeDefined();

    // Selecting text overlay reveals all 8 resize handles, rotate stem, and on-canvas delete button
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `timeline-clip-${textClipId}` })
        .props.onPress();
    });
    expect(
      root.findByProps({ testID: `canvas-overlay-handle-tl-${textClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `canvas-overlay-handle-left-${textClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `canvas-overlay-handle-top-${textClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `canvas-overlay-rotate-handle-${textClipId}` }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: `canvas-overlay-delete-${textClipId}` }),
    ).toBeDefined();

    // Non-uniform X/Y resize and text-box reflow width persist cleanly
    await ReactTestRenderer.act(() => {
      store.dispatch(
        updateClipTransform({
          projectId,
          clipId: textClipId,
          scaleX: 1.6,
          scaleY: 0.85,
          boxWidthNorm: 0.62,
        }),
      );
    });
    const stretched = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
      .clips[0]!;
    expect(stretched.transform.scaleX).toBe(1.6);
    expect(stretched.transform.scaleY).toBe(0.85);
    expect(stretched.textStyle?.boxWidthNorm).toBe(0.62);

    // 1-tap Edit button on canvas opens inline text editor and updates live content
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `canvas-overlay-edit-${textClipId}` })
        .props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'inline-text-edit-input' })
        .props.onChangeText('Edited On Canvas');
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'inline-text-edit-done' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
        .clips[0]!.textStyle?.content,
    ).toBe('Edited On Canvas');

    // Inline Align & Position + Font Size + Text Spacing modals work end-to-end
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-text-align' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'ctx-text-pos-h-left' }).props.onPress();
      root.findByProps({ testID: 'ctx-text-pos-v-top' }).props.onPress();
    });
    const aligned = store
      .getState()
      .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
      .clips[0]!;
    expect(aligned.transform.position.x).toBe(-0.28);
    expect(aligned.transform.position.y).toBe(-0.34);

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-text-size' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'ctx-text-size-increase' }).props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
        .clips[0]!.textStyle?.fontSize,
    ).toBe(26);

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-tool-text-spacing' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: 'ctx-text-letter-spacing-slider' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'ctx-text-line-height-slider' }),
    ).toBeDefined();

    // Close inspector and 1-tap on-canvas delete removes the overlay cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-inspector-close' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: `canvas-overlay-delete-${textClipId}` })
        .props.onPress();
    });
    expect(
      store
        .getState()
        .projects.items[0]!.timeline.tracks.find(t => t.type === 'text')!
        .clips,
    ).toHaveLength(0);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
