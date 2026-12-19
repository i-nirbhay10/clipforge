import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { MediaPickerScreen } from '../src/screens/MediaPickerScreen';
import { projectsReducer } from '../src/store/slices/projectsSlice';
import * as deviceMediaService from '../src/features/media/services/deviceMediaService';
import * as mediaPermissions from '../src/features/media/services/mediaPermissions';

jest.mock('../src/features/media/services/mediaPermissions');
jest.mock('../src/features/media/services/deviceMediaService');

const mockedPermissions = mediaPermissions as jest.Mocked<
  typeof mediaPermissions
>;
const mockedService = deviceMediaService as jest.Mocked<
  typeof deviceMediaService
>;

const SAMPLE_VIDEOS = [
  {
    id: 'vid_101',
    uri: 'content://media/external/video/media/101',
    displayName: 'sunset_drone.mp4',
    mediaType: 'video' as const,
    durationMs: 14_000,
    width: 1920,
    height: 1080,
    sizeBytes: 12_400_000,
    dateModifiedMs: 1_700_000_000_000,
    mimeType: 'video/mp4',
    albumId: 'camera',
    albumName: 'Camera',
    thumbnailUri: 'file:///cache/thumb_101.jpg',
  },
  {
    id: 'vid_102',
    uri: 'content://media/external/video/media/102',
    displayName: 'city_walk.mp4',
    mediaType: 'video' as const,
    durationMs: 22_000,
    width: 1080,
    height: 1920,
    sizeBytes: 18_000_000,
    dateModifiedMs: 1_700_000_050_000,
    mimeType: 'video/mp4',
    albumId: 'camera',
    albumName: 'Camera',
    thumbnailUri: 'file:///cache/thumb_102.jpg',
  },
];

describe('Clipora MediaPickerScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedPermissions.checkMediaPermissions.mockResolvedValue('granted');
    mockedService.queryDeviceMedia.mockResolvedValue(SAMPLE_VIDEOS);
    mockedService.queryDeviceAlbums.mockResolvedValue([
      {
        id: 'camera',
        name: 'Camera',
        count: 2,
        videoCount: 2,
        photoCount: 0,
        coverUri: SAMPLE_VIDEOS[0]!.uri,
        coverMediaType: 'video',
      },
    ]);
    mockedService.getOrGenerateThumbnail.mockResolvedValue(
      'file:///cache/thumb_101.jpg',
    );
  });

  it('selects multiple videos with ordered badges and opens Editor via Next', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });
    const replace = jest.fn();
    const goBack = jest.fn();
    const navigation = { replace, goBack } as never;
    const route = {
      key: 'MediaPicker-1',
      name: 'MediaPicker',
      params: { mode: 'createProject' as const, initialTab: 'videos' as const },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <MediaPickerScreen navigation={navigation} route={route} />
        </Provider>,
      );
      await Promise.resolve();
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'media-tab-videos' })).toBeDefined();
    expect(root.findByProps({ testID: 'media-tab-photos' })).toBeDefined();
    expect(root.findByProps({ testID: 'media-tab-albums' })).toBeDefined();
    expect(root.findByProps({ testID: 'media-search-input' })).toBeDefined();
    expect(root.findByProps({ testID: 'media-sort-button' })).toBeDefined();

    // Select first and second videos
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'media-tile-vid_101' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'media-tile-vid_102' }).props.onPress();
    });

    const countText = root.findByProps({ testID: 'selected-media-count' });
    expect(countText.props.children).toBe(2);

    // Tap bottom Next button -> creates project with 2 clips and navigates to Editor
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'media-picker-next-bottom' }).props.onPress();
    });

    const createdProject = store.getState().projects.items[0];
    expect(createdProject).toBeDefined();
    expect(createdProject?.timeline.tracks[0]?.clips).toHaveLength(2);
    expect(createdProject?.durationMs).toBe(36_000);
    expect(replace).toHaveBeenCalledWith('Editor', {
      projectId: createdProject?.id,
    });

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('shows permission prompt with Android Photo Picker fallback when access is denied', async () => {
    mockedPermissions.checkMediaPermissions.mockResolvedValue('denied');

    const store = configureStore({
      reducer: { projects: projectsReducer },
    });
    const navigation = { replace: jest.fn(), goBack: jest.fn() } as never;
    const route = {
      key: 'MediaPicker-2',
      name: 'MediaPicker',
      params: { mode: 'createProject' as const },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <MediaPickerScreen navigation={navigation} route={route} />
        </Provider>,
      );
      await Promise.resolve();
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'media-permission-state' })).toBeDefined();
    expect(
      root.findByProps({ testID: 'grant-media-permission-button' }),
    ).toBeDefined();
    expect(
      root.findByProps({ testID: 'fallback-system-picker-button' }),
    ).toBeDefined();

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
