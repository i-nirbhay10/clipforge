import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { TransitionsScreen } from '../src/screens/TransitionsScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora TransitionsScreen', () => {
  it('supports adjacent clips timeline, transition categories, duration slider, preview button, and apply to all', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Action Reel',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/10',
            displayName: 'clip_1.mp4',
            mediaType: 'video',
            durationMs: 4000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/c1.jpg',
          },
          {
            uri: 'content://media/external/video/media/11',
            displayName: 'clip_2.mp4',
            mediaType: 'video',
            durationMs: 4000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/c2.jpg',
          },
          {
            uri: 'content://media/external/video/media/12',
            displayName: 'clip_3.mp4',
            mediaType: 'video',
            durationMs: 4000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/c3.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const secondClipId = created.payload.timeline.tracks[0]?.clips[1]?.id!;
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as never;
    const route = {
      key: 'Transitions-1',
      name: 'Transitions',
      params: { projectId, targetClipId: secondClipId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <TransitionsScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'transition-preview-stage' })).toBeDefined();
    expect(root.findByProps({ testID: 'adjacent-clips-timeline' })).toBeDefined();
    expect(root.findByProps({ testID: `transition-seam-${secondClipId}` })).toBeDefined();
    expect(root.findByProps({ testID: 'preview-transition-button' })).toBeDefined();

    // Verify all 6 categories exist
    for (const category of [
      'Basic',
      'Camera',
      'Blur',
      'Light',
      'Motion',
      '3D',
    ]) {
      expect(
        root.findByProps({ testID: `transition-category-${category}` }),
      ).toBeDefined();
    }

    // Select Dissolve (crossfade), adjust duration +0.1s, preview transition
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'transition-card-crossfade' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'transition-duration-increase' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'preview-transition-button' }).props.onPress();
    });

    const clipsAfterSingle =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips ?? [];
    expect(clipsAfterSingle[1]?.transitionIn?.type).toBe('crossfade');
    expect(clipsAfterSingle[1]?.transitionIn?.durationMs).toBe(800);
    expect(clipsAfterSingle[2]?.transitionIn).toBeNull();

    // Toggle Apply to all transitions -> applies to Clip 3 seam too
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'apply-all-transitions-toggle' })
        .props.onPress();
    });

    const clipsAfterAll =
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips ?? [];
    expect(clipsAfterAll[1]?.transitionIn?.type).toBe('crossfade');
    expect(clipsAfterAll[2]?.transitionIn?.type).toBe('crossfade');
    expect(clipsAfterAll[2]?.transitionIn?.durationMs).toBe(800);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
