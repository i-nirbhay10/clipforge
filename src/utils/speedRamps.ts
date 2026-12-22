import { SpeedRampPoint, SpeedRampPresetId } from '../types';

export interface SpeedRampPreset {
  id: SpeedRampPresetId;
  label: string;
  points: readonly SpeedRampPoint[];
}

export const SPEED_RAMP_PRESETS: readonly SpeedRampPreset[] = [
  {
    id: 'none',
    label: 'Normal',
    points: [
      { t: 0, speed: 1 },
      { t: 1, speed: 1 },
    ],
  },
  {
    id: 'montage',
    label: 'Montage',
    points: [
      { t: 0, speed: 2.4 },
      { t: 0.28, speed: 0.6 },
      { t: 0.72, speed: 0.6 },
      { t: 1, speed: 2.2 },
    ],
  },
  {
    id: 'hero',
    label: 'Hero',
    points: [
      { t: 0, speed: 2.2 },
      { t: 0.35, speed: 0.45 },
      { t: 0.65, speed: 0.45 },
      { t: 1, speed: 1.8 },
    ],
  },
  {
    id: 'bullet',
    label: 'Bullet',
    points: [
      { t: 0, speed: 1.8 },
      { t: 0.4, speed: 0.35 },
      { t: 0.6, speed: 0.35 },
      { t: 1, speed: 1.8 },
    ],
  },
  {
    id: 'jumpCut',
    label: 'Jump Cut',
    points: [
      { t: 0, speed: 2.6 },
      { t: 0.25, speed: 0.8 },
      { t: 0.5, speed: 2.6 },
      { t: 0.75, speed: 0.8 },
      { t: 1, speed: 2.4 },
    ],
  },
  {
    id: 'flashIn',
    label: 'Flash In',
    points: [
      { t: 0, speed: 3.0 },
      { t: 0.3, speed: 1.0 },
      { t: 1, speed: 1.0 },
    ],
  },
  {
    id: 'flashOut',
    label: 'Flash Out',
    points: [
      { t: 0, speed: 1.0 },
      { t: 0.7, speed: 1.0 },
      { t: 1, speed: 3.0 },
    ],
  },
] as const;

export function getSpeedRampPreset(id?: SpeedRampPresetId): SpeedRampPreset {
  return (
    SPEED_RAMP_PRESETS.find(preset => preset.id === id) ?? SPEED_RAMP_PRESETS[0]!
  );
}

/**
 * Evaluates smooth cosine-interpolated instantaneous playback speed at normalized
 * clip progress `t` in [0, 1].
 */
export function evaluateSpeedRampAt(
  presetId: SpeedRampPresetId | undefined,
  progress01: number,
  fallbackSpeed: number = 1,
): number {
  if (!presetId || presetId === 'none') {
    return Math.max(0.25, Math.min(4, fallbackSpeed || 1));
  }
  const preset = getSpeedRampPreset(presetId);
  const pts = preset.points;
  const t = Math.max(0, Math.min(1, progress01));
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (t >= a.t && t <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const local = (t - a.t) / span;
      const eased = (1 - Math.cos(local * Math.PI)) / 2;
      const val = a.speed + (b.speed - a.speed) * eased;
      return Math.max(0.25, Math.min(4, Number(val.toFixed(2))));
    }
  }
  return Math.max(0.25, Math.min(4, pts[pts.length - 1]?.speed ?? fallbackSpeed));
}

/**
 * Returns the average speed multiplier of a speed ramp curve so timeline clip
 * duration stays proportional to the velocity curve.
 */
export function getSpeedRampAverageMultiplier(
  presetId: SpeedRampPresetId,
): number {
  if (presetId === 'none') {
    return 1;
  }
  const samples = 20;
  let sum = 0;
  for (let i = 0; i <= samples; i += 1) {
    sum += evaluateSpeedRampAt(presetId, i / samples, 1);
  }
  return Number(Math.max(0.25, Math.min(4, sum / (samples + 1))).toFixed(2));
}
