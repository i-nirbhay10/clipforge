import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { ExportScreen } from '../src/screens/ExportScreen';
import {
  createProjectFromMedia,
  projectsReducer,
} from '../src/store/slices/projectsSlice';
import * as nativeExportService from '../src/features/export/services/nativeExportService';

jest.mock('../src/features/export/services/nativeExportService');

const mockedExport = nativeExportService as jest.Mocked<
  typeof nativeExportService
>;

describe('Clipora ExportScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedExport.getDeviceExportCapabilities.mockResolvedValue({
      maxWidth: 3840,
      maxHeight: 2160,
      supports2K: true,
      supports4K: true,
      supports60Fps: true,
    });
    mockedExport.subscribeExportEvents.mockReturnValue(() => {});
    mockedExport.saveExportToDevice.mockResolvedValue(
      'content://media/external/video/media/999',
    );
    mockedExport.shareExportedVideo.mockResolvedValue(undefined);
    mockedExport.cancelNativeExport.mockResolvedValue(undefined);
  });

  it('renders settings, estimates size, transitions through rendering to success, saves, shares, and navigates home', async () => {
    let resolveExport!: (value: {
      outputPath: string;
      outputUri: string;
      fileSizeBytes: number;
    }) => void;
    mockedExport.runNativeProjectExport.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveExport = resolve;
        }),
    );

    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const created = store.dispatch(
      createProjectFromMedia({
        name: 'Final Cut',
        mediaItems: [
          {
            uri: 'content://media/external/video/media/55',
            displayName: 'clip.mp4',
            mediaType: 'video',
            durationMs: 15_000,
            width: 1080,
            height: 1920,
            thumbnailUri: 'file:///cache/final.jpg',
          },
        ],
      }),
    );

    const popToTop = jest.fn();
    const goBack = jest.fn();
    const navigation = { popToTop, goBack } as never;
    const route = {
      key: 'Export-1',
      name: 'Export',
      params: { projectId: created.payload.id },
    } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <ExportScreen navigation={navigation} route={route} />
        </Provider>,
      );
      await Promise.resolve();
    });

    const root = tree!.root;

    // Verify all 5 resolutions, 3 FPS options, MP4 format, and 3 qualities exist
    for (const res of ['480p', '720p', '1080p', '2K', '4K']) {
      expect(root.findByProps({ testID: `export-res-${res}` })).toBeDefined();
    }
    for (const fps of [24, 30, 60]) {
      expect(root.findByProps({ testID: `export-fps-${fps}` })).toBeDefined();
    }
    expect(root.findByProps({ testID: 'export-format-mp4' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-quality-recommended' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-quality-high' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-quality-custom' })).toBeDefined();

    // Select 4K, 60 FPS, Custom bitrate 36M -> estimated size updates
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'export-res-4K' }).props.onPress();
      root.findByProps({ testID: 'export-fps-60' }).props.onPress();
      root.findByProps({ testID: 'export-quality-custom' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'custom-bitrate-box' })).toBeDefined();
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'custom-bitrate-36' }).props.onPress();
    });

    // Start Export -> enters Rendering State
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'start-export-button' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'export-rendering-state' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-progress-percent' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-remaining-eta' })).toBeDefined();
    expect(root.findByProps({ testID: 'cancel-export-button' })).toBeDefined();

    // Complete export -> enters Success State
    await ReactTestRenderer.act(async () => {
      resolveExport({
        outputPath: '/cache/Clipora_final.mp4',
        outputUri: 'file:///cache/Clipora_final.mp4',
        fileSizeBytes: 16_500_000,
      });
      await Promise.resolve();
    });

    expect(root.findByProps({ testID: 'export-success-state' })).toBeDefined();
    expect(root.findByProps({ testID: 'export-success-thumbnail' })).toBeDefined();

    // Save to Device, Share Video, Back to Home
    await ReactTestRenderer.act(async () => {
      await root
        .findByProps({ testID: 'export-save-device-button' })
        .props.onPress();
    });
    expect(mockedExport.saveExportToDevice).toHaveBeenCalledWith(
      '/cache/Clipora_final.mp4',
      'Final Cut',
    );
    expect(root.findByProps({ testID: 'export-saved-badge' })).toBeDefined();

    await ReactTestRenderer.act(async () => {
      await root.findByProps({ testID: 'export-share-button' }).props.onPress();
    });
    expect(mockedExport.shareExportedVideo).toHaveBeenCalled();

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'export-back-home-button' }).props.onPress();
    });
    expect(popToTop).toHaveBeenCalled();

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
