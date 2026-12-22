import { TimelineClip } from '../../../types';
import { MUSIC_LIBRARY_TRACKS } from '../data/audioCatalog';

/**
 * Generates timeline-aligned beat marker timestamps (in ms, relative to clip
 * timelineStartMs) for an audio clip using decoded PCM waveform peaks when
 * available or the track's catalog BPM / rhythmic grid.
 */
export function generateBeatMarkersForClip(
  clip: TimelineClip,
  waveformPeaks?: readonly number[] | null,
): number[] {
  const durationMs = Math.max(0, Math.round(clip.timelineDurationMs));
  if (durationMs < 500) {
    return [];
  }

  // 1. Prefer real transient peak detection when PCM waveform peaks are decoded
  if (waveformPeaks && waveformPeaks.length >= 12) {
    const avg =
      waveformPeaks.reduce((sum, v) => sum + v, 0) / waveformPeaks.length;
    const threshold = Math.max(0.45, avg * 1.18);
    const minSpacingMs = 340;
    const markers: number[] = [];

    for (let i = 1; i < waveformPeaks.length - 1; i += 1) {
      const val = waveformPeaks[i] ?? 0;
      const prev = waveformPeaks[i - 1] ?? 0;
      const next = waveformPeaks[i + 1] ?? 0;
      if (val >= threshold && val >= prev && val >= next) {
        const offsetMs = Math.round((i / waveformPeaks.length) * durationMs);
        const last = markers[markers.length - 1];
        if (
          offsetMs >= 180 &&
          offsetMs <= durationMs - 180 &&
          (last === undefined || offsetMs - last >= minSpacingMs)
        ) {
          markers.push(offsetMs);
        }
      }
    }

    if (markers.length >= 2) {
      return markers.slice(0, 64);
    }
  }

  // 2. Fall back to exact catalog BPM (scaled by clip playbackSpeed) or 116 BPM
  const matchedTrack = MUSIC_LIBRARY_TRACKS.find(
    track => track.title.toLowerCase() === clip.displayName.toLowerCase(),
  );
  const baseBpm = matchedTrack?.bpm ?? 116;
  const effectiveBpm = Math.max(
    50,
    Math.min(220, baseBpm * (clip.playbackSpeed || 1)),
  );
  // Place markers on every beat (or every 2 beats for fast tempos to stay clean)
  const beatIntervalMs = Math.round(
    (60_000 / effectiveBpm) * (effectiveBpm >= 145 ? 2 : 1),
  );

  const markers: number[] = [];
  for (
    let offsetMs = beatIntervalMs;
    offsetMs < durationMs - 150 && markers.length < 64;
    offsetMs += beatIntervalMs
  ) {
    markers.push(offsetMs);
  }
  return markers;
}
