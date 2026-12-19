import { useEffect, useState } from 'react';
import { getOrGenerateFilmstrip } from '../services/deviceMediaService';

/**
 * Asynchronously fetches disk-cached multi-frame filmstrip URIs for a video clip.
 * Returns an empty array when unavailable so callers can gracefully fall back to
 * the clip's single thumbnailUri.
 */
export function useClipFilmstrip(
  uri: string | null | undefined,
  startMs: number,
  endMs: number,
  frameCount: number,
  enabled: boolean = true,
): string[] {
  const [frames, setFrames] = useState<string[]>([]);

  useEffect(() => {
    if (!enabled || !uri || frameCount <= 0) {
      setFrames([]);
      return;
    }

    let cancelled = false;
    getOrGenerateFilmstrip(uri, startMs, endMs, frameCount).then(result => {
      if (!cancelled && result.length > 0) {
        setFrames(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, endMs, frameCount, startMs, uri]);

  return frames;
}
