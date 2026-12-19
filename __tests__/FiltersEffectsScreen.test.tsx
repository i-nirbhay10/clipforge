import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { FiltersEffectsScreen } from '../src/screens/FiltersEffectsScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora FiltersEffectsScreen', () => {
  it('supports filter categories, thumbnail selection, intensity, before/after compare, visual effects, and apply to all clips', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Color Grade Project',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/1',
            displayName: 'shot_a.mp4',
            mediaType: 'video',
            durationMs: 6000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/a.jpg',
          },
          {
            uri: 'content://media/external/video/media/2',
            displayName: 'shot_b.mp4',
            mediaType: 'video',
            durationMs: 5000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/b.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const firstClipId = created.payload.timeline.tracks[0]?.clips[0]?.id;
    const navigation = { goBack: jest.fn() } as never;
    const route = {
      key: 'FiltersEffects-1',
      name: 'FiltersEffects',
      params: { projectId, clipId: firstClipId, initialMode: 'filters' as const },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <FiltersEffectsScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'filter-live-preview' })).toBeDefined();
    expect(root.findByProps({ testID: 'filter-compare-toggle' })).toBeDefined();

    // Verify all 7 filter categories exist
    for (const category of [
      'Cinematic',
      'Vintage',
      'Retro',
      'Film',
      'Black and White',
      'Nature',
      'Portrait',
    ]) {
      expect(
        root.findByProps({ testID: `filter-category-${category}` }),
      ).toBeDefined();
    }

    // Select a Cinematic filter and adjust intensity
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'filter-thumb-cinematic_teal' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'intensity-decrease' }).props.onPress();
    });

    const firstClipAfterFilter =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips[0];
    expect(firstClipAfterFilter?.effects[0]?.type).toBe('filter:cinematic_teal');
    expect(firstClipAfterFilter?.effects[0]?.intensity).toBe(0.75);

    // Cycle Before/After/Split comparison cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'filter-compare-toggle' }).props.onPress();
      root.findByProps({ testID: 'filter-compare-toggle' }).props.onPress();
    });

    // Switch to Effects tab and verify all 6 effects exist
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'studio-mode-effects' }).props.onPress();
    });
    for (const effectId of [
      'glitch',
      'blur',
      'lightLeaks',
      'vhs',
      'motionBlur',
      'cinematic',
    ]) {
      expect(
        root.findByProps({ testID: `effect-thumb-${effectId}` }),
      ).toBeDefined();
    }

    // Select Glitch effect and toggle Apply to all clips
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'effect-thumb-glitch' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'apply-to-all-clips-toggle' })
        .props.onPress();
    });

    const clips =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips ?? [];
    expect(clips).toHaveLength(2);
    expect(
      clips[1]?.effects.some(e => e.type === 'filter:cinematic_teal'),
    ).toBe(true);
    expect(clips[1]?.effects.some(e => e.type === 'effect:glitch')).toBe(true);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
