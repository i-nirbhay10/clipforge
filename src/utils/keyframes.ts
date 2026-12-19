import { Keyframe, KeyframeProperty, TimelineClip } from '../types';

export type KeyframeEasing = Keyframe['easing'];

/**
 * Evaluates normalized progress t in [0, 1] using standard NLE easing curves.
 */
export function applyKeyframeEasing(
  t: number,
  easing: KeyframeEasing = 'easeInOut',
): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return clamped;
    case 'easeIn':
      return clamped * clamped;
    case 'easeOut':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'easeInOut':
    default:
      return clamped < 0.5
        ? 2 * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
  }
}

/**
 * Interpolates a single animated property across sorted keyframes at clip-local time.
 */
export function evaluateKeyframeTrack(
  keyframes: Keyframe[],
  property: KeyframeProperty,
  localTimeMs: number,
  fallbackValue: number,
): number {
  const matching = keyframes
    .filter(kf => kf.property === property)
    .sort((a, b) => a.timeMs - b.timeMs);

  if (matching.length === 0) {
    return fallbackValue;
  }
  const first = matching[0]!;
  if (matching.length === 1 || localTimeMs <= first.timeMs) {
    return first.value;
  }
  const last = matching[matching.length - 1]!;
  if (localTimeMs >= last.timeMs) {
    return last.value;
  }

  for (let i = 0; i < matching.length - 1; i += 1) {
    const prev = matching[i]!;
    const next = matching[i + 1]!;
    if (localTimeMs >= prev.timeMs && localTimeMs <= next.timeMs) {
      const span = Math.max(1, next.timeMs - prev.timeMs);
      const rawT = (localTimeMs - prev.timeMs) / span;
      const easedT = applyKeyframeEasing(rawT, next.easing);
      return prev.value + (next.value - prev.value) * easedT;
    }
  }

  return fallbackValue;
}

export interface EvaluatedClipTransform {
  scale: number;
  opacity: number;
  rotationDeg: number;
  positionX: number;
  positionY: number;
  volume: number;
}

/**
 * Evaluates all animatable properties for a clip at clip-local elapsed milliseconds.
 */
export function evaluateClipKeyframes(
  clip: TimelineClip,
  localTimeMs: number,
): EvaluatedClipTransform {
  const kfs = clip.keyframes;
  if (!kfs || kfs.length === 0) {
    return {
      scale: clip.transform.scale,
      opacity: clip.opacity,
      rotationDeg: clip.transform.rotationDeg,
      positionX: clip.transform.position.x,
      positionY: clip.transform.position.y,
      volume: clip.volume,
    };
  }
  return {
    scale: Math.max(
      0.15,
      Math.min(
        3,
        evaluateKeyframeTrack(kfs, 'scale', localTimeMs, clip.transform.scale),
      ),
    ),
    opacity: Math.max(
      0,
      Math.min(
        1,
        evaluateKeyframeTrack(kfs, 'opacity', localTimeMs, clip.opacity),
      ),
    ),
    rotationDeg: evaluateKeyframeTrack(
      kfs,
      'rotationDeg',
      localTimeMs,
      clip.transform.rotationDeg,
    ),
    positionX: Math.max(
      -0.48,
      Math.min(
        0.48,
        evaluateKeyframeTrack(
          kfs,
          'positionX',
          localTimeMs,
          clip.transform.position.x,
        ),
      ),
    ),
    positionY: Math.max(
      -0.48,
      Math.min(
        0.48,
        evaluateKeyframeTrack(
          kfs,
          'positionY',
          localTimeMs,
          clip.transform.position.y,
        ),
      ),
    ),
    volume: Math.max(
      0,
      Math.min(
        1.5,
        evaluateKeyframeTrack(kfs, 'volume', localTimeMs, clip.volume),
      ),
    ),
  };
}
