import { AspectRatioPreset, TextOverlayStyle } from '../../../types';

interface CachedTextLayout {
  fingerprint: string;
  lines: string[];
}

const layoutCache = new Map<string, CachedTextLayout>();

/**
 * Builds a deterministic fingerprint for a text overlay's typography and canvas
 * aspect ratio so cached preview line breaks are only reused when exact styling matches.
 */
export function buildTextLayoutFingerprint(params: {
  aspectRatio: AspectRatioPreset;
  textStyle: Pick<
    TextOverlayStyle,
    | 'content'
    | 'fontFamily'
    | 'fontSize'
    | 'isBold'
    | 'isItalic'
    | 'backgroundColor'
    | 'strokeWidth'
    | 'letterSpacing'
    | 'boxWidthNorm'
  >;
}): string {
  const s = params.textStyle;
  return [
    params.aspectRatio,
    s.content,
    s.fontFamily ?? 'System',
    s.fontSize ?? 22,
    s.isBold === false ? '0' : '1',
    s.isItalic ? '1' : '0',
    s.backgroundColor && s.backgroundColor !== 'transparent' ? '1' : '0',
    s.strokeWidth ?? 0,
    s.letterSpacing ?? 0,
    s.boxWidthNorm ?? 0.88,
  ].join('|');
}

const MAX_CACHE_ENTRIES = 120;

export function setCachedTextLines(
  clipId: string,
  fingerprint: string,
  lines: string[],
): void {
  if (!clipId || lines.length === 0) {
    return;
  }
  if (!layoutCache.has(clipId) && layoutCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = layoutCache.keys().next().value;
    if (oldestKey !== undefined) {
      layoutCache.delete(oldestKey);
    }
  }
  layoutCache.set(clipId, { fingerprint, lines });
}

export function getCachedTextLines(
  clipId: string,
  fingerprint: string,
): string[] | null {
  const entry = layoutCache.get(clipId);
  if (!entry || entry.fingerprint !== fingerprint) {
    return null;
  }
  return entry.lines;
}
