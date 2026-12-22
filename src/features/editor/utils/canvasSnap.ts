export interface CanvasSnapGuides {
  isDragging: boolean;
  centerX: boolean;
  centerY: boolean;
  safeLeft: boolean;
  safeRight: boolean;
  safeTop: boolean;
  safeBottom: boolean;
}

export const EMPTY_CANVAS_SNAP_GUIDES: CanvasSnapGuides = {
  isDragging: false,
  centerX: false,
  centerY: false,
  safeLeft: false,
  safeRight: false,
  safeTop: false,
  safeBottom: false,
};

/** 10% inset title/action safe-zone boundary (normalized from canvas center). */
export const SAFE_ZONE_INSET_RATIO = 0.1;
export const SAFE_ZONE_EDGE_NORM = 0.5 - SAFE_ZONE_INSET_RATIO; // 0.40 -> snaps overlay center at ±0.38
export const SAFE_ZONE_SNAP_NORM = 0.38;

export const MIN_OVERLAY_SCALE = 0.2;
export const MAX_OVERLAY_SCALE = 4.0;
export const MAX_OVERLAY_OFFSET_NORM = 0.65;

export const SNAP_THRESHOLD_PX = 9;
export const SNAP_ROTATION_THRESHOLD_DEG = 5;

/**
 * Normalizes any degree value into continuous [0, 360) for clean 360° display
 * and storage without losing orientation across full revolutions.
 */
export function normalizeDegrees360(deg: number): number {
  'worklet';
  const mod = ((deg % 360) + 360) % 360;
  return mod === 360 ? 0 : mod;
}

/**
 * Snaps an angle cleanly to cardinal 0° / 90° / 180° / 270° magnetic stops
 * within SNAP_ROTATION_THRESHOLD_DEG.
 */
export function snapAngle360Worklet(deg: number): {
  angle: number;
  snappedAnchor: number;
} {
  'worklet';
  const norm = normalizeDegrees360(deg);
  const anchors = [0, 90, 180, 270];
  for (let i = 0; i < anchors.length; i += 1) {
    const target = anchors[i]!;
    const dist = Math.min(
      Math.abs(norm - target),
      360 - Math.abs(norm - target),
    );
    if (dist <= SNAP_ROTATION_THRESHOLD_DEG) {
      return { angle: target, snappedAnchor: target };
    }
  }
  return { angle: norm, snappedAnchor: -1 };
}
