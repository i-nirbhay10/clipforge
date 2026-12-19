import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { TrimSplitScreen } from '../src/screens/TrimSplitScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora TrimSplitScreen', () => {
  it('supports frame stepping, trimming, splitting, duplicating, and deleting clips', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Skate Edit',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/99',
            displayName: 'kickflip.mp4',
            mediaType: 'video',
            durationMs: 8000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/kickflip.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const clipId = created.payload.timeline.tracks[0]?.clips[0]?.id;
    const goBack = jest.fn();
    const navigation = { goBack } as never;
    const route = {
      key: 'TrimSplit-1',
      name: 'TrimSplit',
      params: { projectId, clipId },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <TrimSplitScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'precision-trim-timeline' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-handle-start' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-handle-end' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-selected-region' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-play-pause' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-prev-frame' })).toBeDefined();
    expect(root.findByProps({ testID: 'trim-next-frame' })).toBeDefined();
    expect(
      root.findByProps({ testID: 'trim-selected-duration' }).props.children,
    ).toBe('00:08.0');

    // Step forward 15 frames (~500ms at 30fps) so Split & Trim are valid
    for (let i = 0; i < 15; i += 1) {
      await ReactTestRenderer.act(() => {
        root.findByProps({ testID: 'trim-next-frame' }).props.onPress();
      });
    }
    expect(
      root.findByProps({ testID: 'trim-current-duration' }).props.children,
    ).not.toBe('00:00.0');

    // Split clip at playhead -> 2 clips on Main Video track
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'trim-action-split' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(2);

    // Duplicate selected clip -> 3 clips
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'trim-action-duplicate' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(3);

    // Delete selected clip -> 2 clips
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'trim-action-delete' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(2);

    // Undo restores 3rd clip cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'trim-undo-button' }).props.onPress();
    });
    expect(
      store.getState().projects.items[0]?.timeline.tracks[0]?.clips,
    ).toHaveLength(3);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
