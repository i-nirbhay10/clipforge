export interface SnapObjectTarget {
  id: string;
  /** Pixel offset from canvas center X */
  cx: number;
  /** Pixel offset from canvas center Y */
  cy: number;
}

export interface CanvasSnapGuides {
  isDragging: boolean;
  isResizing?: boolean;
  centerX: boolean;
  centerY: boolean;
  safeLeft: boolean;
  safeRight: boolean;
  safeTop: boolean;
  safeBottom: boolean;
  edgeLeft?: boolean;
  edgeRight?: boolean;
  edgeTop?: boolean;
  edgeBottom?: boolean;
  /** Dynamic pixel offset from canvas center when aligned to another object */
  objectGuideX?: number | null;
  objectGuideY?: number | null;
}

export const EMPTY_CANVAS_SNAP_GUIDES: CanvasSnapGuides = {
  isDragging: false,
  isResizing: false,
  centerX: false,
  centerY: false,
  safeLeft: false,
  safeRight: false,
  safeTop: false,
  safeBottom: false,
  edgeLeft: false,
  edgeRight: false,
  edgeTop: false,
  edgeBottom: false,
  objectGuideX: null,
  objectGuideY: null,
};

/** Canonical canvas alignment anchor positions (normalized from center) */
export const CANVAS_ALIGN_X = {
  left: -0.28,
  center: 0,
  right: 0.28,
} as const;

export const CANVAS_ALIGN_Y = {
  top: -0.34,
  middle: 0,
  bottom: 0.34,
} as const;

export const DEFAULT_LINE_HEIGHT_MULTIPLIER = 1.24;

/** 10% inset title/action safe-zone boundary (normalized from canvas center). */
export const SAFE_ZONE_INSET_RATIO = 0.1;
export const SAFE_ZONE_EDGE_NORM = 0.5 - SAFE_ZONE_INSET_RATIO; // 0.40 -> exact 10% inset line
export const SAFE_ZONE_SNAP_NORM = 0.38;

export const MIN_OVERLAY_SCALE = 0.2;
export const MAX_OVERLAY_SCALE = 4.0;
export const MAX_OVERLAY_OFFSET_NORM = 0.65;

export const SNAP_THRESHOLD_PX = 9;
export const SNAP_RATIO_THRESHOLD = 0.045;
export const SNAP_ROTATION_THRESHOLD_DEG = 5;

/**
 * Clamps any overlay scale factor to [MIN_OVERLAY_SCALE, MAX_OVERLAY_SCALE].
 */
export function clampScaleWorklet(scale: number): number {
  'worklet';
  return Math.max(MIN_OVERLAY_SCALE, Math.min(MAX_OVERLAY_SCALE, scale));
}

/**
 * Converts a [0, 360) stored rotation angle to a signed [-180, 180] angle
 * for intuitive slider display and preset matching.
 */
export function normalizeSignedAngle(deg: number): number {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  return norm > 180 ? norm - 360 : norm;
}

/**
 * Builds pixel-space center snap targets for all sibling overlays on the canvas.
 */
export function buildSiblingSnapTargets(
  clips: ReadonlyArray<{
    id: string;
    transform: { position: { x: number; y: number } };
  }>,
  excludeId: string,
  frameW: number,
  frameH: number,
): SnapObjectTarget[] {
  const targets: SnapObjectTarget[] = [];
  for (let i = 0; i < clips.length; i += 1) {
    const other = clips[i]!;
    if (other.id !== excludeId) {
      targets.push({
        id: other.id,
        cx: other.transform.position.x * frameW,
        cy: other.transform.position.y * frameH,
      });
    }
  }
  return targets;
}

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
