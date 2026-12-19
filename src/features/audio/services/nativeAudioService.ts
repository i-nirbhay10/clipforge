import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

export interface ImportedAudioResult {
  uri: string;
  displayName: string;
  durationMs: number;
  mimeType: string;
}

export interface PreviewAudioStatus {
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  uri: string | null;
}

export interface AudioLayerPlaybackSpec {
  clipId: string;
  uri: string;
  positionMs: number;
  volume: number;
  speed: number;
}

interface CliporaAudioNativeModule {
  pickLocalAudio(): Promise<ImportedAudioResult | null>;
  startVoiceoverRecording(): Promise<string>;
  stopVoiceoverRecording(): Promise<ImportedAudioResult | null>;
  cancelVoiceoverRecording(): Promise<boolean>;
  extractAudioWaveform?(uriString: string, sampleCount: number): Promise<number[]>;
  ensureCatalogTrackAudio?(
    trackId: string,
    bpm: number,
    durationMs: number,
    style: string,
  ): Promise<string>;
  previewAudioTrack?(
    uriString: string,
    startMs: number,
    endMs: number,
  ): Promise<boolean>;
  pausePreviewAudio?(): void;
  seekPreviewAudio?(positionMs: number): void;
  updatePreviewAudioRange?(startMs: number, endMs: number): void;
  getPreviewAudioStatus?(): Promise<PreviewAudioStatus>;
  stopPreviewAudio?(): void;
  syncAudioPreview?(
    uriString: string | null,
    positionMs: number,
    volume: number,
    isPlaying: boolean,
  ): void;
  syncAudioLayers?(layersJson: string, isPlaying: boolean): void;
  releaseAudioClipPlayer?(clipId: string): void;
  stopAudioPreview?(): void;
}

const nativeAudio = NativeModules.CliporaAudio as
  | CliporaAudioNativeModule
  | undefined;

const waveformMemoryCache = new Map<string, number[]>();
const waveformInflight = new Map<string, Promise<number[]>>();
const catalogAudioUriCache = new Map<string, string>();
const catalogAudioInflight = new Map<string, Promise<string | null>>();

export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'Microphone Access',
      message:
        'Clipora needs microphone access to record voiceovers directly onto your timeline.',
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    },
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

export async function pickLocalAudioFile(): Promise<ImportedAudioResult | null> {
  if (!nativeAudio) {
    return null;
  }
  return nativeAudio.pickLocalAudio();
}

export async function startVoiceoverRecording(): Promise<string | null> {
  if (!nativeAudio) {
    return null;
  }
  return nativeAudio.startVoiceoverRecording();
}

export async function stopVoiceoverRecording(): Promise<ImportedAudioResult | null> {
  if (!nativeAudio) {
    return null;
  }
  return nativeAudio.stopVoiceoverRecording();
}

export async function cancelVoiceoverRecording(): Promise<void> {
  if (!nativeAudio) {
    return;
  }
  await nativeAudio.cancelVoiceoverRecording();
}

export async function getOrExtractAudioWaveform(
  uri: string,
  sampleCount: number = 48,
): Promise<number[]> {
  const safeCount = Math.max(12, Math.min(96, Math.round(sampleCount)));
  const key = `${uri}_${safeCount}`;
  const cached = waveformMemoryCache.get(key);
  if (cached) {
    return cached;
  }

  if (!nativeAudio || typeof nativeAudio.extractAudioWaveform !== 'function') {
    return [];
  }

  const inflight = waveformInflight.get(key);
  if (inflight) {
    return inflight;
  }

  const req = nativeAudio
    .extractAudioWaveform(uri, safeCount)
    .then(peaks => {
      const valid = Array.isArray(peaks) ? peaks : [];
      if (valid.length > 0) {
        waveformMemoryCache.set(key, valid);
      }
      return valid;
    })
    .catch(() => [])
    .finally(() => {
      waveformInflight.delete(key);
    });

  waveformInflight.set(key, req);
  return req;
}

export function hasNativeCatalogAudioSynth(): boolean {
  return Boolean(
    nativeAudio && typeof nativeAudio.ensureCatalogTrackAudio === 'function',
  );
}

export function getCachedCatalogTrackAudioUri(trackId: string): string | null {
  return catalogAudioUriCache.get(trackId) ?? null;
}

export async function ensureCatalogTrackAudioUri(params: {
  trackId: string;
  bpm?: number;
  durationMs: number;
  synthStyle: string;
}): Promise<string | null> {
  const cached = catalogAudioUriCache.get(params.trackId);
  if (cached) {
    return cached;
  }
  if (!nativeAudio || typeof nativeAudio.ensureCatalogTrackAudio !== 'function') {
    return null;
  }
  const inflight = catalogAudioInflight.get(params.trackId);
  if (inflight) {
    return inflight;
  }
  const req = nativeAudio
    .ensureCatalogTrackAudio(
      params.trackId,
      params.bpm ?? 116,
      params.durationMs,
      params.synthStyle,
    )
    .then(uri => {
      if (uri) {
        catalogAudioUriCache.set(params.trackId, uri);
      }
      return uri || null;
    })
    .catch(() => null)
    .finally(() => {
      catalogAudioInflight.delete(params.trackId);
    });
  catalogAudioInflight.set(params.trackId, req);
  return req;
}

export async function startAudioTrackPreview(params: {
  uri: string;
  startMs: number;
  endMs: number;
}): Promise<boolean> {
  if (!nativeAudio || typeof nativeAudio.previewAudioTrack !== 'function') {
    return false;
  }
  try {
    return await nativeAudio.previewAudioTrack(
      params.uri,
      Math.max(0, Math.round(params.startMs)),
      Math.max(0, Math.round(params.endMs)),
    );
  } catch {
    return false;
  }
}

export function pauseAudioTrackPreview(): void {
  if (!nativeAudio || typeof nativeAudio.pausePreviewAudio !== 'function') {
    return;
  }
  nativeAudio.pausePreviewAudio();
}

export function seekAudioTrackPreview(positionMs: number): void {
  if (!nativeAudio || typeof nativeAudio.seekPreviewAudio !== 'function') {
    return;
  }
  nativeAudio.seekPreviewAudio(Math.max(0, Math.round(positionMs)));
}

export function updateAudioTrackPreviewRange(
  startMs: number,
  endMs: number,
): void {
  if (!nativeAudio || typeof nativeAudio.updatePreviewAudioRange !== 'function') {
    return;
  }
  nativeAudio.updatePreviewAudioRange(
    Math.max(0, Math.round(startMs)),
    Math.max(0, Math.round(endMs)),
  );
}

export async function getAudioTrackPreviewStatus(): Promise<PreviewAudioStatus> {
  if (!nativeAudio || typeof nativeAudio.getPreviewAudioStatus !== 'function') {
    return { isPlaying: false, positionMs: 0, durationMs: 0, uri: null };
  }
  try {
    return await nativeAudio.getPreviewAudioStatus();
  } catch {
    return { isPlaying: false, positionMs: 0, durationMs: 0, uri: null };
  }
}

export function stopAudioTrackPreview(): void {
  if (!nativeAudio || typeof nativeAudio.stopPreviewAudio !== 'function') {
    return;
  }
  nativeAudio.stopPreviewAudio();
}

export function syncNativeAudioPreview(params: {
  uri: string | null;
  positionMs: number;
  volume: number;
  isPlaying: boolean;
}): void {
  if (!nativeAudio || typeof nativeAudio.syncAudioPreview !== 'function') {
    return;
  }
  nativeAudio.syncAudioPreview(
    params.uri,
    Math.max(0, Math.round(params.positionMs)),
    Math.max(0, Math.min(1.5, params.volume)),
    params.isPlaying,
  );
}

export function syncNativeAudioLayers(
  layers: AudioLayerPlaybackSpec[],
  isPlaying: boolean,
): void {
  if (!nativeAudio) {
    return;
  }
  if (typeof nativeAudio.syncAudioLayers === 'function') {
    const normalized = layers.slice(0, 3).map(layer => ({
      clipId: layer.clipId,
      uri: layer.uri,
      positionMs: Math.max(0, Math.round(layer.positionMs)),
      volume: Math.max(0, Math.min(1.5, layer.volume)),
      speed: Math.max(0.25, Math.min(4, layer.speed)),
    }));
    nativeAudio.syncAudioLayers(JSON.stringify(normalized), isPlaying);
    return;
  }
  // Fallback for older native builds
  const primary = layers[0];
  syncNativeAudioPreview({
    uri: primary?.uri ?? null,
    positionMs: primary?.positionMs ?? 0,
    volume: primary?.volume ?? 0,
    isPlaying: isPlaying && Boolean(primary),
  });
}

export function releaseNativeAudioClipPlayer(clipId: string): void {
  if (!nativeAudio || typeof nativeAudio.releaseAudioClipPlayer !== 'function') {
    return;
  }
  nativeAudio.releaseAudioClipPlayer(clipId);
}

export function evictWaveformCacheForUri(uri: string | null | undefined): void {
  if (!uri) {
    return;
  }
  for (const key of waveformMemoryCache.keys()) {
    if (key.startsWith(`${uri}_`)) {
      waveformMemoryCache.delete(key);
    }
  }
}

/**
 * Releases native playback resources and waveform cache entries when an audio
 * clip is deleted from the timeline. Single shared cleanup helper used by both
 * EditorScreen and AudioEditorScreen.
 */
export function cleanupAudioClipResources(
  clipId: string,
  mediaSourceUri: string | null | undefined,
): void {
  releaseNativeAudioClipPlayer(clipId);
  evictWaveformCacheForUri(mediaSourceUri);
}

/**
 * Picks a local audio file via Android SAF and normalizes it into timeline clip
 * fields so EditorScreen and AudioEditorScreen share one consistent import flow.
 */
export async function importLocalAudioClipPayload(): Promise<{
  title: string;
  durationMs: number;
  sourceUri: string;
} | null> {
  const picked = await pickLocalAudioFile();
  if (!picked) {
    return null;
  }
  return {
    title: picked.displayName.replace(/\.[^/.]+$/, '').trim() || 'Imported Audio',
    durationMs: Math.max(500, picked.durationMs),
    sourceUri: picked.uri,
  };
}

export function stopNativeAudioPreview(): void {
  if (!nativeAudio || typeof nativeAudio.stopAudioPreview !== 'function') {
    return;
  }
  nativeAudio.stopAudioPreview();
}
