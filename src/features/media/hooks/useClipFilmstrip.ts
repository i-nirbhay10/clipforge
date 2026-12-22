import { useEffect, useRef, useState } from 'react';
import { getOrGenerateFilmstrip } from '../services/deviceMediaService';

/**
 * Asynchronously fetches disk-cached multi-frame filmstrip URIs for a video clip.
 * Preserves previously decoded frames during zoom/trim density changes so the
 * timeline never flashes blank while higher-density tiles decode on Android.
 */
export function useClipFilmstrip(
  uri: string | null | undefined,
  startMs: number,
  endMs: number,
  frameCount: number,
  enabled: boolean = true,
): string[] {
  const [frames, setFrames] = useState<string[]>([]);
  const lastUriRef = useRef<string | null | undefined>(uri);

  useEffect(() => {
    if (!enabled || !uri || frameCount <= 0) {
      lastUriRef.current = uri;
      setFrames([]);
      return;
    }

    if (lastUriRef.current !== uri) {
      lastUriRef.current = uri;
      setFrames([]);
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
