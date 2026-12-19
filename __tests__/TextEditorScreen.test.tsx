import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { TextEditorScreen } from '../src/screens/TextEditorScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora TextEditorScreen', () => {
  it('supports adding text, typography, colors, background, outline, animations, position, rotation, and auto captions', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Title Sequence',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/77',
            displayName: 'opener.mp4',
            mediaType: 'video',
            durationMs: 10_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/opener.jpg',
          },
        ],
      }),
    );

    const projectId = created.payload.id;
    const navigation = { goBack: jest.fn() } as never;
    const route = {
      key: 'TextEditor-1',
      name: 'TextEditor',
      params: { projectId, initialMode: 'text' as const },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <TextEditorScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'text-live-preview' })).toBeDefined();
    expect(root.findByProps({ testID: 'bottom-text-timeline' })).toBeDefined();

    // Add Text
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-add-button' }).props.onPress();
    });

    // Edit content, italic, alignment
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'text-content-input' })
        .props.onChangeText('Golden Hour');
      root.findByProps({ testID: 'text-italic-toggle' }).props.onPress();
      root.findByProps({ testID: 'text-align-left' }).props.onPress();
    });

    // Font family & font size
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-inspector-tab-font' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'font-preset-serif' }).props.onPress();
      root.findByProps({ testID: 'font-size-32' }).props.onPress();
    });

    // Color, background, outline
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-inspector-tab-style' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-color-#22D3EE' }).props.onPress();
      root.findByProps({ testID: 'text-bg-purple' }).props.onPress();
      root.findByProps({ testID: 'text-outline-black' }).props.onPress();
    });

    // Animation preset
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'text-inspector-tab-animate' })
        .props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-anim-pop' }).props.onPress();
    });

    // Position & rotation
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-inspector-tab-layout' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'pos-bottom' }).props.onPress();
      root.findByProps({ testID: 'text-rotate-15' }).props.onPress();
    });

    const textTrack = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'text');
    const clip = textTrack?.clips[0];
    expect(clip?.textStyle?.content).toBe('Golden Hour');
    expect(clip?.textStyle?.isItalic).toBe(true);
    expect(clip?.textStyle?.alignment).toBe('left');
    expect(clip?.textStyle?.fontFamily).toBe('serif');
    expect(clip?.textStyle?.fontSize).toBe(32);
    expect(clip?.textStyle?.color).toBe('#22D3EE');
    expect(clip?.textStyle?.strokeColor).toBe('#000000');
    expect(clip?.textStyle?.animation).toBe('pop');
    expect(clip?.transform.position.y).toBe(0.34);
    expect(clip?.transform.rotationDeg).toBe(15);

    // Adjust timeline duration +0.5s
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-duration-longer' }).props.onPress();
    });
    const resized = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'text')
      ?.clips[0];
    expect(resized?.timelineDurationMs).toBe(3500);

    // Auto Captions & Subtitle Editor
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'text-auto-captions-button' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'generate-auto-captions-button' })
        .props.onPress();
    });

    const allTextAfterCaptions = store
      .getState()
      .projects.items[0]?.timeline.tracks.find(t => t.type === 'text')?.clips;
    expect(allTextAfterCaptions?.length).toBeGreaterThan(2);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
