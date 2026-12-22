import { NativeEventEmitter, NativeModules, Share } from 'react-native';
import { Project } from '../../../types';
import {
  DeviceExportCapabilities,
  ExportCompletedResult,
  ExportFrameRate,
  ExportProgressEvent,
  ExportResolution,
} from '../types';
import { resolutionToHeight } from '../utils/exportEstimator';

interface CliporaExportNativeModule {
  getDeviceExportCapabilities(): Promise<DeviceExportCapabilities>;
  exportProject(configJson: string): Promise<ExportCompletedResult>;
  cancelExport(): Promise<boolean>;
  saveToGallery(filePath: string, displayName: string): Promise<string>;
  shareVideo(contentUriString: string, title: string): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const nativeExport = NativeModules.CliporaExport as
  | CliporaExportNativeModule
  | undefined;

export function isNativeExportAvailable(): boolean {
  return Boolean(nativeExport);
}

export async function getDeviceExportCapabilities(): Promise<DeviceExportCapabilities> {
  if (!nativeExport) {
    return {
      maxWidth: 1920,
      maxHeight: 1080,
      supports2K: true,
      supports4K: true,
      supports60Fps: true,
    };
  }
  return nativeExport.getDeviceExportCapabilities();
}

export function subscribeExportEvents(handlers: {
  onProgress?: (event: ExportProgressEvent) => void;
  onCompleted?: (result: ExportCompletedResult) => void;
  onFailed?: (error: { message: string }) => void;
}): () => void {
  if (!nativeExport) {
    return () => {};
  }
  const emitter = new NativeEventEmitter(nativeExport);
  const subs = [
    handlers.onProgress
      ? emitter.addListener('onExportProgress', (payload: Object) =>
          handlers.onProgress?.(payload as ExportProgressEvent),
        )
      : null,
    handlers.onCompleted
      ? emitter.addListener('onExportCompleted', (payload: Object) =>
          handlers.onCompleted?.(payload as ExportCompletedResult),
        )
      : null,
    handlers.onFailed
      ? emitter.addListener('onExportFailed', (payload: Object) =>
          handlers.onFailed?.(payload as { message: string }),
        )
      : null,
  ];
  return () => {
    subs.forEach(sub => sub?.remove());
  };
}

export async function runNativeProjectExport(params: {
  project: Project;
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  bitrateMbps: number;
}): Promise<ExportCompletedResult> {
  if (!nativeExport) {
    throw new Error(
      'Native Media3 Transformer module is available on Android device builds.',
    );
  }

  const mainClips =
    params.project.timeline.tracks
      .filter(track => track.type === 'video' && !track.isHidden)
      .flatMap(track => track.clips) ?? [];

  const textClips =
    params.project.timeline.tracks
      .filter(track => track.type === 'text' && !track.isHidden)
      .flatMap(track => track.clips) ?? [];

  const overlayClips =
    params.project.timeline.tracks
      .filter(track => track.type === 'overlay' && !track.isHidden)
      .flatMap(track => track.clips) ?? [];

  const audioClips = params.project.timeline.tracks
    .filter(track => track.type === 'audio' && !track.isHidden && !track.isMuted)
    .flatMap(track => track.clips);

  const overlays = [...textClips, ...overlayClips]
    .filter(
      clip =>
        Boolean(clip.textStyle?.content?.trim()) ||
        (clip.type === 'image' &&
          Boolean(clip.mediaSourceUri || clip.thumbnailUri)),
    )
    .map(clip => ({
      id: clip.id,
      type: clip.type,
      uri: clip.mediaSourceUri ?? clip.thumbnailUri ?? null,
      stickerCategory: clip.stickerCategory ?? null,
      timelineStartMs: clip.timelineStartMs,
      timelineDurationMs: clip.timelineDurationMs,
      positionX: clip.transform.position.x,
      positionY: clip.transform.position.y,
      scale: clip.transform.scale,
      opacity: clip.opacity,
      rotationDeg: clip.transform.rotationDeg,
      textStyle: clip.textStyle
        ? {
            content: clip.textStyle.content ?? clip.displayName,
            fontFamily: clip.textStyle.fontFamily ?? 'System',
            fontSize: clip.textStyle.fontSize ?? 24,
            color: clip.textStyle.color ?? '#FFFFFF',
            backgroundColor: clip.textStyle.backgroundColor ?? null,
            strokeColor: clip.textStyle.strokeColor ?? null,
            strokeWidth: clip.textStyle.strokeWidth ?? 0,
            alignment: clip.textStyle.alignment ?? 'center',
            isBold: Boolean(clip.textStyle.isBold),
            isItalic: Boolean(clip.textStyle.isItalic),
          }
        : null,
    }));

  const config = {
    projectId: params.project.id,
    projectName: params.project.name,
    aspectRatio: params.project.aspectRatio,
    canvasWidth: params.project.canvasWidth,
    canvasHeight: params.project.canvasHeight,
    canvasBackground: params.project.canvasBackground ?? null,
    targetHeight: resolutionToHeight(params.resolution),
    frameRate: params.frameRate,
    bitrateMbps: params.bitrateMbps,
    clips: mainClips.map(clip => {
      const filterFx = clip.effects.find(e => e.type.startsWith('filter:'));
      const visualFx = clip.effects.find(e => e.type.startsWith('effect:'));
      return {
        uri: clip.mediaSourceUri,
        type: clip.type,
        sourceStartMs: clip.sourceStartMs,
        sourceEndMs: clip.sourceEndMs,
        timelineStartMs: clip.timelineStartMs,
        timelineDurationMs: clip.timelineDurationMs,
        playbackSpeed: clip.playbackSpeed,
        isReversed: Boolean(clip.isReversed),
        volume: clip.volume,
        isMuted: clip.isMuted,
        fadeInMs: clip.fadeInMs,
        fadeOutMs: clip.fadeOutMs,
        opacity: clip.opacity,
        rotationDeg: clip.transform.rotationDeg,
        scale: clip.transform.scale,
        flipH: Boolean(clip.transform.flipH),
        flipV: Boolean(clip.transform.flipV),
        cropPreset: clip.transform.cropPreset ?? 'original',
        colorGrading: clip.colorGrading ?? null,
        transitionIn: clip.transitionIn ?? null,
        filterId: filterFx ? filterFx.type.replace('filter:', '') : 'none',
        filterIntensity: filterFx?.intensity ?? 0,
        effectId: visualFx ? visualFx.type.replace('effect:', '') : 'none',
        effectIntensity: visualFx?.intensity ?? 0,
      };
    }),
    overlays,
    audioClips: audioClips
      .filter(clip => Boolean(clip.mediaSourceUri))
      .map(clip => ({
        uri: clip.mediaSourceUri,
        sourceStartMs: clip.sourceStartMs,
        sourceEndMs: clip.sourceEndMs,
        timelineStartMs: clip.timelineStartMs,
        timelineDurationMs: clip.timelineDurationMs,
        playbackSpeed: clip.playbackSpeed,
        volume: clip.volume,
        isMuted: clip.isMuted,
        fadeInMs: clip.fadeInMs,
        fadeOutMs: clip.fadeOutMs,
      })),
  };

  return nativeExport.exportProject(JSON.stringify(config));
}

export async function cancelNativeExport(): Promise<void> {
  if (!nativeExport) {
    return;
  }
  await nativeExport.cancelExport();
}

export async function saveExportToDevice(
  filePath: string,
  displayName: string,
): Promise<string> {
  if (!nativeExport) {
    return filePath;
  }
  return nativeExport.saveToGallery(filePath, displayName);
}

export async function shareExportedVideo(
  uriOrPath: string,
  title: string,
): Promise<void> {
  if (nativeExport) {
    await nativeExport.shareVideo(uriOrPath, title);
    return;
  }
  await Share.share({
    title,
    message: `Exported from Clipora: ${title}`,
    url: uriOrPath,
  });
}
