export type ExportResolution = '480p' | '720p' | '1080p' | '2K' | '4K';

export type ExportFrameRate = 24 | 30 | 60;

export type ExportFormat = 'MP4' | 'HEVC' | 'M4A';

export const EXPORT_FORMATS: readonly {
  id: ExportFormat;
  label: string;
  codecLabel: string;
}[] = [
  { id: 'MP4', label: 'MP4', codecLabel: 'H.264' },
  { id: 'HEVC', label: 'HEVC', codecLabel: 'H.265' },
  { id: 'M4A', label: 'Audio', codecLabel: 'M4A' },
] as const;

export type ExportQualityPreset = 'recommended' | 'high' | 'custom';

export type ExportScreenPhase = 'configure' | 'rendering' | 'success' | 'error';

export interface DeviceExportCapabilities {
  maxWidth: number;
  maxHeight: number;
  supports2K: boolean;
  supports4K: boolean;
  supports60Fps: boolean;
}

export interface ExportProgressEvent {
  progress: number;
  elapsedMs: number;
  estimatedRemainingMs: number;
}

export interface ExportCompletedResult {
  outputPath: string;
  outputUri: string;
  fileSizeBytes: number;
}

export const EXPORT_RESOLUTIONS: readonly {
  id: ExportResolution;
  label: string;
  shortHeight: number;
}[] = [
  { id: '480p', label: '480p', shortHeight: 480 },
  { id: '720p', label: '720p', shortHeight: 720 },
  { id: '1080p', label: '1080p', shortHeight: 1080 },
  { id: '2K', label: '2K', shortHeight: 1440 },
  { id: '4K', label: '4K', shortHeight: 2160 },
] as const;

export const EXPORT_FRAME_RATES: readonly ExportFrameRate[] = [
  24, 30, 60,
] as const;

export const EXPORT_QUALITIES: readonly {
  id: ExportQualityPreset;
  label: string;
  subtitle: string;
}[] = [
  { id: 'recommended', label: 'Recommended', subtitle: 'Balanced size' },
  { id: 'high', label: 'High', subtitle: 'Sharp detail' },
  { id: 'custom', label: 'Custom', subtitle: 'Manual bitrate' },
] as const;
