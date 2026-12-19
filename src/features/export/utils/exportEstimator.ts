import {
  ExportFrameRate,
  ExportQualityPreset,
  ExportResolution,
} from '../types';

const BASE_BITRATE_MBPS: Record<ExportResolution, number> = {
  '480p': 3.5,
  '720p': 6.5,
  '1080p': 12,
  '2K': 22,
  '4K': 40,
};

export function resolveBitrateMbps(params: {
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  quality: ExportQualityPreset;
  customBitrateMbps: number;
}): number {
  if (params.quality === 'custom') {
    return Math.min(60, Math.max(2, Math.round(params.customBitrateMbps)));
  }

  const base = BASE_BITRATE_MBPS[params.resolution];
  const fpsFactor =
    params.frameRate === 60 ? 1.4 : params.frameRate === 24 ? 0.9 : 1;
  const qualityFactor = params.quality === 'high' ? 1.35 : 1;

  return Number((base * fpsFactor * qualityFactor).toFixed(1));
}

export function estimateFileSizeMb(
  durationMs: number,
  videoBitrateMbps: number,
  audioBitrateKbps: number = 128,
): number {
  const durationSec = Math.max(1, durationMs / 1000);
  const totalMbps = videoBitrateMbps + audioBitrateKbps / 1000;
  const bytes = (totalMbps * 1_000_000 * durationSec) / 8;
  return Number((bytes / (1024 * 1024)).toFixed(1));
}

export function formatFileSize(bytesOrMb: number, isBytes: boolean = false): string {
  const mb = isBytes ? bytesOrMb / (1024 * 1024) : bytesOrMb;
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  if (mb < 1) {
    return `${Math.max(0.1, mb).toFixed(1)} MB`;
  }
  return `${mb.toFixed(1)} MB`;
}

export function formatRemainingEta(remainingMs: number): string {
  const safeSec = Math.max(0, Math.ceil(remainingMs / 1000));
  if (safeSec <= 1) {
    return 'Almost done...';
  }
  if (safeSec < 60) {
    return `~${safeSec}s remaining`;
  }
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `~${mins}m ${secs}s remaining`;
}

export function resolutionToHeight(resolution: ExportResolution): number {
  switch (resolution) {
    case '480p':
      return 480;
    case '720p':
      return 720;
    case '2K':
      return 1440;
    case '4K':
      return 2160;
    case '1080p':
    default:
      return 1080;
  }
}
