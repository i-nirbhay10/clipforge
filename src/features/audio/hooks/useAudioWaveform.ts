import { useEffect, useState } from 'react';
import { getOrExtractAudioWaveform } from '../services/nativeAudioService';

/**
 * Extracts and caches normalized PCM amplitude peaks (0.08..1.0) for an audio
 * or video clip URI. Returns null until real peaks are available so UI bars can
 * display a smooth deterministic fallback.
 */
export function useAudioWaveform(
  uri: string | null | undefined,
  enabled: boolean = true,
  sampleCount: number = 48,
): number[] | null {
  const [peaks, setPeaks] = useState<number[] | null>(null);

  useEffect(() => {
    if (!enabled || !uri) {
      setPeaks(null);
      return;
    }

    let cancelled = false;
    getOrExtractAudioWaveform(uri, sampleCount).then(result => {
      if (!cancelled && result.length > 0) {
        setPeaks(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, sampleCount, uri]);

  return peaks;
}
