import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextLayoutEvent,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip, Vec2 } from '../../../types';
import {
  triggerHapticImpact,
  triggerHapticSelection,
  triggerHapticTick,
} from '../../../utils';
import {
  CanvasSnapGuides,
  clampScaleWorklet,
  DEFAULT_LINE_HEIGHT_MULTIPLIER,
  EMPTY_CANVAS_SNAP_GUIDES,
  MAX_OVERLAY_OFFSET_NORM,
  MAX_OVERLAY_SCALE,
  MIN_OVERLAY_SCALE,
  normalizeDegrees360,
  SAFE_ZONE_EDGE_NORM,
  SNAP_RATIO_THRESHOLD,
  SNAP_THRESHOLD_PX,
  snapAngle360Worklet,
  SnapObjectTarget,
} from '../utils/canvasSnap';
import {
  buildTextLayoutFingerprint,
  setCachedTextLines,
} from '../utils/textLayoutCache';
import { NativeVideoSurface } from './NativeVideoSurface';

export interface OverlayTransformPatch {
  position?: Vec2;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotationDeg?: number;
  boxWidthNorm?: number;
}

type ActiveHandleId =
  | 'tl'
  | 'tr'
  | 'bl'
  | 'br'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'rotate'
  | null;

interface InteractiveOverlayNodeProps {
  overlay: TimelineClip;
  aspectRatio?: AspectRatioPreset;
  frameW: number;
  frameH: number;
  posX: number;
  posY: number;
  rotDeg: number;
  scale: number;
  scaleX?: number;
  scaleY?: number;
  opacity: number;
  isSelected: boolean;
  isFullscreen: boolean;
  isPlaying?: boolean;
  isActive?: boolean;
  playheadMs?: number;
  siblingTargets?: readonly SnapObjectTarget[];
  onSelect?: (clipId: string) => void;
  onCommitTransform?: (clipId: string, patch: OverlayTransformPatch) => void;
  onRequestEditText?: (clipId: string) => void;
  onDelete?: (clipId: string) => void;
  onSnapGuideChange?: (guides: CanvasSnapGuides) => void;
}

/**
 * Symmetric transparent gutter around the selected bounding frame so all
 * corner handles, edge pills, top quick actions, and the bottom rotate stem
 * stay 100% inside Android touch hit-test bounds without shifting center.
 */
const CHROME_PAD = 38;

/**
 * Unified 60fps UI-thread gesture overlay supporting ALL overlay types
 * (text, captions, stickers, emojis, images, PiP videos, and custom objects):
 * - Free 1-finger drag with edge-aware center, safe-zone, and canvas-edge snapping
 * - 4 Corner Handles for proportional resizing anchored at the opposite corner
 * - 4 Edge Pill Handles (Left/Right/Top/Bottom) for free horizontal & vertical resizing
 *   with 1:1 aspect-ratio magnetic snap and edge alignment guides
 * - Bottom-Center Rotate Stem Handle for smooth 360° rotation with cardinal snaps
 * - Simultaneous 2-finger pinch-to-resize and 360° rotation
 * - Counter-scaled handles & borders so chrome never distorts at any scale or stretch
 */
function InteractiveOverlayNodeBase({
  overlay,
  aspectRatio = '9:16',
  frameW,
  frameH,
  posX,
  posY,
  rotDeg,
  scale,
  scaleX,
  scaleY,
  opacity,
  isSelected,
  isFullscreen,
  isPlaying = false,
  isActive = true,
  playheadMs = 0,
  siblingTargets = [],
  onSelect,
  onCommitTransform,
  onRequestEditText,
  onDelete,
  onSnapGuideChange,
}: InteractiveOverlayNodeProps) {
  const safeW = Math.max(80, frameW);
  const safeH = Math.max(80, frameH);
  const isSticker = overlay.type === 'sticker';
  const isPipImage = overlay.type === 'image';
  const isPipVideo = overlay.type === 'video';
  const isPipMedia = isPipImage || isPipVideo;
  const isTextOverlay = !isSticker && !isPipMedia && Boolean(overlay.textStyle);
  const textStyle = overlay.textStyle;
  const interactive = !isFullscreen && Boolean(onCommitTransform || onSelect);
  const showChrome = isSelected && !isFullscreen;

  const basePipW = Math.round(safeW * 0.44);
  const basePipH = Math.round(basePipW * 1.25);
  const initialScaleX = scaleX ?? scale ?? 1;
  const initialScaleY = scaleY ?? scale ?? 1;
  const initialBoxWidthNorm = Math.max(
    0.22,
    Math.min(0.95, textStyle?.boxWidthNorm ?? 0.88),
  );

  const [gestureHud, setGestureHud] = useState<string | null>(null);
  const [activeHandle, setActiveHandle] = useState<ActiveHandleId>(null);
  const [liveBoxWidthNorm, setLiveBoxWidthNorm] = useState<number>(
    initialBoxWidthNorm,
  );

  const txSV = useSharedValue(posX * safeW);
  const tySV = useSharedValue(posY * safeH);
  const scaleXSV = useSharedValue(initialScaleX);
  const scaleYSV = useSharedValue(initialScaleY);
  const rotSV = useSharedValue(normalizeDegrees360(rotDeg || 0));
  const boxWidthNormSV = useSharedValue(initialBoxWidthNorm);
  const startBoxWidthNormSV = useSharedValue(initialBoxWidthNorm);

  const baseWSV = useSharedValue(isPipMedia ? basePipW : 120);
  const baseHSV = useSharedValue(isPipMedia ? basePipH : 40);
  const hasMeasuredSV = useSharedValue(isPipMedia ? 1 : 0);

  const startTxSV = useSharedValue(0);
  const startTySV = useSharedValue(0);
  const startScaleXSV = useSharedValue(1);
  const startScaleYSV = useSharedValue(1);
  const startRotSV = useSharedValue(0);

  const rotateStartAngleSV = useSharedValue(0);
  const rotateRadiusSV = useSharedValue(56);

  const frameWSV = useSharedValue(safeW);
  const frameHSV = useSharedValue(safeH);
  const siblingsSV = useSharedValue<readonly SnapObjectTarget[]>(siblingTargets);
  const lastSnapKeySV = useSharedValue('');
  const lastSnapCountSV = useSharedValue(0);
  const lastSnapRotSV = useSharedValue(-1);
  const lastAspectSnappedSV = useSharedValue(0);
  const activeGestureCountSV = useSharedValue(0);

  useEffect(() => {
    siblingsSV.value = siblingTargets;
  }, [siblingTargets, siblingsSV]);

  useEffect(() => {
    frameWSV.value = safeW;
    frameHSV.value = safeH;
    if (isPipMedia) {
      baseWSV.value = basePipW;
      baseHSV.value = basePipH;
      hasMeasuredSV.value = 1;
    }
    if (activeGestureCountSV.value === 0) {
      txSV.value = posX * safeW;
      tySV.value = posY * safeH;
      scaleXSV.value = initialScaleX;
      scaleYSV.value = initialScaleY;
      rotSV.value = normalizeDegrees360(rotDeg || 0);
      boxWidthNormSV.value = initialBoxWidthNorm;
      setLiveBoxWidthNorm(initialBoxWidthNorm);
    }
  }, [
    activeGestureCountSV,
    baseHSV,
    basePipH,
    basePipW,
    baseWSV,
    boxWidthNormSV,
    frameHSV,
    frameWSV,
    hasMeasuredSV,
    initialBoxWidthNorm,
    initialScaleX,
    initialScaleY,
    isPipMedia,
    posX,
    posY,
    rotDeg,
    rotSV,
    safeH,
    safeW,
    scaleXSV,
    scaleYSV,
    txSV,
    tySV,
  ]);

  const handleContentLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (isPipMedia) {
        return;
      }
      const { width, height } = event.nativeEvent.layout;
      if (width > 8 && height > 8) {
        baseWSV.value = width;
        baseHSV.value = height;
        hasMeasuredSV.value = 1;
      }
    },
    [baseHSV, baseWSV, hasMeasuredSV, isPipMedia],
  );

  const handleSelect = useCallback(() => {
    triggerHapticSelection();
    onSelect?.(overlay.id);
  }, [onSelect, overlay.id]);

  const handleResetTransform = useCallback(() => {
    triggerHapticImpact();
    txSV.value = 0;
    tySV.value = 0;
    scaleXSV.value = 1;
    scaleYSV.value = 1;
    rotSV.value = 0;
    boxWidthNormSV.value = 0.88;
    setLiveBoxWidthNorm(0.88);
    onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
    setGestureHud(null);
    setActiveHandle(null);
    onCommitTransform?.(overlay.id, {
      position: { x: 0, y: 0 },
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      rotationDeg: 0,
      ...(isTextOverlay ? { boxWidthNorm: 0.88 } : {}),
    });
  }, [
    boxWidthNormSV,
    isTextOverlay,
    onCommitTransform,
    onSnapGuideChange,
    overlay.id,
    rotSV,
    scaleXSV,
    scaleYSV,
    txSV,
    tySV,
  ]);

  const handleDoubleTap = useCallback(() => {
    if (isTextOverlay && onRequestEditText) {
      triggerHapticSelection();
      onSelect?.(overlay.id);
      onRequestEditText(overlay.id);
      return;
    }
    handleResetTransform();
  }, [
    handleResetTransform,
    isTextOverlay,
    onRequestEditText,
    onSelect,
    overlay.id,
  ]);

  const handleLiveBoxWidth = useCallback((nextNorm: number) => {
    setLiveBoxWidthNorm(nextNorm);
  }, []);

  const handleEmitSnap = useCallback(
    (guides: CanvasSnapGuides, haptic: boolean) => {
      if (haptic) {
        triggerHapticTick(30);
      }
      onSnapGuideChange?.(guides);
    },
    [onSnapGuideChange],
  );

  const handleEmitHud = useCallback((label: string | null) => {
    setGestureHud(label);
  }, []);

  const handleSetActiveHandle = useCallback((id: ActiveHandleId) => {
    setActiveHandle(id);
  }, []);

  const handleCommit = useCallback(
    (
      finalTx: number,
      finalTy: number,
      finalSX: number,
      finalSY: number,
      finalRot: number,
      finalBoxWidthNorm?: number,
    ) => {
      onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
      setGestureHud(null);
      setActiveHandle(null);
      if (!onCommitTransform) {
        return;
      }
      const nextPosX = Math.max(
        -MAX_OVERLAY_OFFSET_NORM,
        Math.min(MAX_OVERLAY_OFFSET_NORM, finalTx / safeW),
      );
      const nextPosY = Math.max(
        -MAX_OVERLAY_OFFSET_NORM,
        Math.min(MAX_OVERLAY_OFFSET_NORM, finalTy / safeH),
      );
      const clampedSX = Number(
        Math.max(
          MIN_OVERLAY_SCALE,
          Math.min(MAX_OVERLAY_SCALE, finalSX),
        ).toFixed(2),
      );
      const clampedSY = Number(
        Math.max(
          MIN_OVERLAY_SCALE,
          Math.min(MAX_OVERLAY_SCALE, finalSY),
        ).toFixed(2),
      );
      const avgScale = Number(((clampedSX + clampedSY) / 2).toFixed(2));
      const patch: OverlayTransformPatch = {
        position: {
          x: Number(nextPosX.toFixed(3)),
          y: Number(nextPosY.toFixed(3)),
        },
        scale: avgScale,
        scaleX: clampedSX,
        scaleY: clampedSY,
        rotationDeg: Math.round(normalizeDegrees360(finalRot)),
      };
      if (isTextOverlay && finalBoxWidthNorm !== undefined) {
        patch.boxWidthNorm = Number(
          Math.max(0.22, Math.min(0.95, finalBoxWidthNorm)).toFixed(2),
        );
      }
      onCommitTransform(overlay.id, patch);
    },
    [
      isTextOverlay,
      onCommitTransform,
      onSnapGuideChange,
      overlay.id,
      safeH,
      safeW,
    ],
  );

  // Build simultaneous body gestures (drag, 2-finger proportional pinch, 2-finger rotate, tap, double-tap)
  const composedBodyGesture = useMemo(() => {
    const doubleTap = Gesture.Tap()
      .enabled(interactive && Boolean(onCommitTransform || onRequestEditText))
      .numberOfTaps(2)
      .maxDuration(260)
      .onEnd((_event, success) => {
        'worklet';
        if (success) {
          scheduleOnRN(handleDoubleTap);
        }
      });

    const singleTap = Gesture.Tap()
      .enabled(interactive)
      .numberOfTaps(1)
      .maxDuration(250)
      .requireExternalGestureToFail(doubleTap)
      .onEnd((_event, success) => {
        'worklet';
        if (success) {
          scheduleOnRN(handleSelect);
        }
      });

    const pan = Gesture.Pan()
      .enabled(interactive && Boolean(onCommitTransform))
      .minDistance(3)
      .maxPointers(2)
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startTxSV.value = txSV.value;
        startTySV.value = tySV.value;
        lastSnapKeySV.value = '';
        lastSnapCountSV.value = 0;
        scheduleOnRN(handleSelect);
        scheduleOnRN(
          handleEmitSnap,
          { ...EMPTY_CANVAS_SNAP_GUIDES, isDragging: true },
          false,
        );
      })
      .onUpdate(event => {
        'worklet';
        const w = frameWSV.value;
        const h = frameHSV.value;
        const maxX = w * MAX_OVERLAY_OFFSET_NORM;
        const maxY = h * MAX_OVERLAY_OFFSET_NORM;
        const safeEdgeX = w * SAFE_ZONE_EDGE_NORM;
        const safeEdgeY = h * SAFE_ZONE_EDGE_NORM;
        const halfW = (baseWSV.value * scaleXSV.value) / 2;
        const halfH = (baseHSV.value * scaleYSV.value) / 2;
        const unrotated =
          Math.min(rotSV.value, 360 - rotSV.value) < 2;

        let nextX = Math.max(
          -maxX,
          Math.min(maxX, startTxSV.value + event.translationX),
        );
        let nextY = Math.max(
          -maxY,
          Math.min(maxY, startTySV.value + event.translationY),
        );

        let centerX = false;
        let centerY = false;
        let safeLeft = false;
        let safeRight = false;
        let safeTop = false;
        let safeBottom = false;
        let edgeLeft = false;
        let edgeRight = false;
        let edgeTop = false;
        let edgeBottom = false;

        // Horizontal magnetic snap: center -> sibling objects -> safe-zone edges -> canvas edges
        let objectGuideX: number | null = null;
        let objectGuideY: number | null = null;
        const sibs = siblingsSV.value;

        if (Math.abs(nextX) <= SNAP_THRESHOLD_PX) {
          nextX = 0;
          centerX = true;
        } else {
          for (let i = 0; i < sibs.length; i += 1) {
            const sib = sibs[i]!;
            if (Math.abs(nextX - sib.cx) <= SNAP_THRESHOLD_PX) {
              nextX = sib.cx;
              objectGuideX = sib.cx;
              break;
            }
          }
          if (objectGuideX === null && unrotated) {
            if (Math.abs(nextX - halfW + safeEdgeX) <= SNAP_THRESHOLD_PX) {
              nextX = -safeEdgeX + halfW;
              safeLeft = true;
            } else if (
              Math.abs(nextX + halfW - safeEdgeX) <= SNAP_THRESHOLD_PX
            ) {
              nextX = safeEdgeX - halfW;
              safeRight = true;
            } else if (Math.abs(nextX - halfW + w / 2) <= SNAP_THRESHOLD_PX) {
              nextX = -w / 2 + halfW;
              edgeLeft = true;
            } else if (Math.abs(nextX + halfW - w / 2) <= SNAP_THRESHOLD_PX) {
              nextX = w / 2 - halfW;
              edgeRight = true;
            }
          }
        }

        // Vertical magnetic snap: center -> sibling objects -> safe-zone edges -> canvas edges
        if (Math.abs(nextY) <= SNAP_THRESHOLD_PX) {
          nextY = 0;
          centerY = true;
        } else {
          for (let i = 0; i < sibs.length; i += 1) {
            const sib = sibs[i]!;
            if (Math.abs(nextY - sib.cy) <= SNAP_THRESHOLD_PX) {
              nextY = sib.cy;
              objectGuideY = sib.cy;
              break;
            }
          }
          if (objectGuideY === null && unrotated) {
            if (Math.abs(nextY - halfH + safeEdgeY) <= SNAP_THRESHOLD_PX) {
              nextY = -safeEdgeY + halfH;
              safeTop = true;
            } else if (
              Math.abs(nextY + halfH - safeEdgeY) <= SNAP_THRESHOLD_PX
            ) {
              nextY = safeEdgeY - halfH;
              safeBottom = true;
            } else if (Math.abs(nextY - halfH + h / 2) <= SNAP_THRESHOLD_PX) {
              nextY = -h / 2 + halfH;
              edgeTop = true;
            } else if (Math.abs(nextY + halfH - h / 2) <= SNAP_THRESHOLD_PX) {
              nextY = h / 2 - halfH;
              edgeBottom = true;
            }
          }
        }

        txSV.value = nextX;
        tySV.value = nextY;

        const snapCount =
          (centerX ? 1 : 0) +
          (centerY ? 1 : 0) +
          (safeLeft ? 1 : 0) +
          (safeRight ? 1 : 0) +
          (safeTop ? 1 : 0) +
          (safeBottom ? 1 : 0) +
          (edgeLeft ? 1 : 0) +
          (edgeRight ? 1 : 0) +
          (edgeTop ? 1 : 0) +
          (edgeBottom ? 1 : 0) +
          (objectGuideX !== null ? 1 : 0) +
          (objectGuideY !== null ? 1 : 0);

        const nextObjXKey = objectGuideX !== null ? Math.round(objectGuideX) : 'n';
        const nextObjYKey = objectGuideY !== null ? Math.round(objectGuideY) : 'n';
        const snapKey = `${centerX ? 1 : 0}${centerY ? 1 : 0}${safeLeft ? 1 : 0}${safeRight ? 1 : 0}${safeTop ? 1 : 0}${safeBottom ? 1 : 0}${edgeLeft ? 1 : 0}${edgeRight ? 1 : 0}${edgeTop ? 1 : 0}${edgeBottom ? 1 : 0}:${nextObjXKey}:${nextObjYKey}`;

        if (snapKey !== lastSnapKeySV.value) {
          const newlySnapped = snapCount > lastSnapCountSV.value;
          lastSnapKeySV.value = snapKey;
          lastSnapCountSV.value = snapCount;
          scheduleOnRN(
            handleEmitSnap,
            {
              isDragging: true,
              centerX,
              centerY,
              safeLeft,
              safeRight,
              safeTop,
              safeBottom,
              edgeLeft,
              edgeRight,
              edgeTop,
              edgeBottom,
              objectGuideX,
              objectGuideY,
            },
            newlySnapped,
          );
          if (centerX && centerY) {
            scheduleOnRN(handleEmitHud, 'CENTER');
          } else if (objectGuideX !== null && objectGuideY !== null) {
            scheduleOnRN(handleEmitHud, 'ALIGN OBJECT');
          } else if (objectGuideX !== null || objectGuideY !== null) {
            scheduleOnRN(handleEmitHud, 'ALIGN OBJ');
          } else if (centerX) {
            scheduleOnRN(handleEmitHud, 'CENTER X');
          } else if (centerY) {
            scheduleOnRN(handleEmitHud, 'CENTER Y');
          } else if (safeTop) {
            scheduleOnRN(handleEmitHud, 'SAFE TOP');
          } else if (safeBottom) {
            scheduleOnRN(handleEmitHud, 'SAFE BOTTOM');
          } else if (safeLeft) {
            scheduleOnRN(handleEmitHud, 'SAFE LEFT');
          } else if (safeRight) {
            scheduleOnRN(handleEmitHud, 'SAFE RIGHT');
          } else if (edgeLeft || edgeRight || edgeTop || edgeBottom) {
            scheduleOnRN(handleEmitHud, 'EDGE SNAP');
          } else {
            scheduleOnRN(handleEmitHud, null);
          }
        }
      })
      .onFinalize(() => {
        'worklet';
        if (activeGestureCountSV.value <= 0) {
          return;
        }
        activeGestureCountSV.value -= 1;
        if (activeGestureCountSV.value === 0) {
          scheduleOnRN(
            handleCommit,
            txSV.value,
            tySV.value,
            scaleXSV.value,
            scaleYSV.value,
            rotSV.value,
          );
        }
      });

    const pinch = Gesture.Pinch()
      .enabled(interactive && Boolean(onCommitTransform))
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startScaleXSV.value = scaleXSV.value;
        startScaleYSV.value = scaleYSV.value;
        scheduleOnRN(handleSelect);
      })
      .onUpdate(event => {
        'worklet';
        const minR = Math.max(
          MIN_OVERLAY_SCALE / Math.max(0.05, startScaleXSV.value),
          MIN_OVERLAY_SCALE / Math.max(0.05, startScaleYSV.value),
        );
        const maxR = Math.min(
          MAX_OVERLAY_SCALE / Math.max(0.05, startScaleXSV.value),
          MAX_OVERLAY_SCALE / Math.max(0.05, startScaleYSV.value),
        );
        const ratio = Math.max(minR, Math.min(maxR, event.scale));
        const nextSX = startScaleXSV.value * ratio;
        const nextSY = startScaleYSV.value * ratio;
        scaleXSV.value = nextSX;
        scaleYSV.value = nextSY;
        const isUniform = Math.abs(nextSX - nextSY) < 0.02;
        scheduleOnRN(
          handleEmitHud,
          isUniform
            ? `${Math.round(nextSX * 100)}% · ${Math.round(normalizeDegrees360(rotSV.value))}°`
            : `W ${Math.round(nextSX * 100)}% · H ${Math.round(nextSY * 100)}%`,
        );
      })
      .onFinalize(() => {
        'worklet';
        if (activeGestureCountSV.value <= 0) {
          return;
        }
        activeGestureCountSV.value -= 1;
        if (activeGestureCountSV.value === 0) {
          scheduleOnRN(
            handleCommit,
            txSV.value,
            tySV.value,
            scaleXSV.value,
            scaleYSV.value,
            rotSV.value,
          );
        }
      });

    const rotation = Gesture.Rotation()
      .enabled(interactive && Boolean(onCommitTransform))
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startRotSV.value = rotSV.value;
        lastSnapRotSV.value = -1;
        scheduleOnRN(handleSelect);
      })
      .onUpdate(event => {
        'worklet';
        const rawDeg = startRotSV.value + (event.rotation * 180) / Math.PI;
        const { angle, snappedAnchor } = snapAngle360Worklet(rawDeg);
        rotSV.value = angle;
        if (snappedAnchor >= 0 && snappedAnchor !== lastSnapRotSV.value) {
          lastSnapRotSV.value = snappedAnchor;
          scheduleOnRN(triggerHapticTick, 30);
        } else if (snappedAnchor < 0) {
          lastSnapRotSV.value = -1;
        }
        const avgPct = Math.round(((scaleXSV.value + scaleYSV.value) / 2) * 100);
        scheduleOnRN(handleEmitHud, `${avgPct}% · ${Math.round(angle)}°`);
      })
      .onFinalize(() => {
        'worklet';
        if (activeGestureCountSV.value <= 0) {
          return;
        }
        activeGestureCountSV.value -= 1;
        if (activeGestureCountSV.value === 0) {
          scheduleOnRN(
            handleCommit,
            txSV.value,
            tySV.value,
            scaleXSV.value,
            scaleYSV.value,
            rotSV.value,
          );
        }
      });

    return Gesture.Simultaneous(doubleTap, singleTap, pan, pinch, rotation);
  }, [
    activeGestureCountSV,
    baseHSV,
    baseWSV,
    frameHSV,
    frameWSV,
    handleCommit,
    handleDoubleTap,
    handleEmitHud,
    handleEmitSnap,
    handleSelect,
    interactive,
    lastSnapCountSV,
    lastSnapKeySV,
    lastSnapRotSV,
    onCommitTransform,
    onRequestEditText,
    rotSV,
    scaleXSV,
    scaleYSV,
    siblingsSV,
    startRotSV,
    startScaleXSV,
    startScaleYSV,
    startTxSV,
    startTySV,
    txSV,
    tySV,
  ]);

  /**
   * Direct handle gesture factory:
   * - Edge handles (`dirX !== 0 && dirY === 0` or `dirY !== 0 && dirX === 0`) perform
   *   free horizontal or vertical resizing anchored at the opposite edge, with 1:1
   *   aspect-ratio snap & canvas/safe-zone edge snapping.
   * - Corner handles (`dirX !== 0 && dirY !== 0`) perform proportional resizing
   *   anchored at the opposite corner, with safe-zone & canvas edge snapping.
   */
  const createResizeHandleGesture = useCallback(
    (handleId: ActiveHandleId, dirX: -1 | 0 | 1, dirY: -1 | 0 | 1) =>
      Gesture.Pan()
        .enabled(interactive && isSelected && Boolean(onCommitTransform))
        .minPointers(1)
        .maxPointers(1)
        .minDistance(1)
        .onStart(() => {
          'worklet';
          activeGestureCountSV.value += 1;
          startTxSV.value = txSV.value;
          startTySV.value = tySV.value;
          startScaleXSV.value = scaleXSV.value;
          startScaleYSV.value = scaleYSV.value;
          startBoxWidthNormSV.value = boxWidthNormSV.value;
          lastSnapKeySV.value = '';
          lastSnapCountSV.value = 0;
          lastAspectSnappedSV.value = 0;
          scheduleOnRN(handleSetActiveHandle, handleId);
          scheduleOnRN(triggerHapticSelection);
          scheduleOnRN(
            handleEmitSnap,
            { ...EMPTY_CANVAS_SNAP_GUIDES, isDragging: false, isResizing: true },
            false,
          );
        })
        .onUpdate(event => {
          'worklet';
          const bw = Math.max(20, baseWSV.value);
          const bh = Math.max(20, baseHSV.value);
          const s0x = startScaleXSV.value;
          const s0y = startScaleYSV.value;
          const w0 = bw * s0x;
          const h0 = bh * s0y;

          const rad = (rotSV.value * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const unrotated = Math.min(rotSV.value, 360 - rotSV.value) < 2;

          // Project screen drag vector into object's local rotated coordinate system
          const localDx = event.translationX * cos + event.translationY * sin;
          const localDy = -event.translationX * sin + event.translationY * cos;

          const fw = frameWSV.value;
          const fh = frameHSV.value;
          const safeEdgeX = fw * SAFE_ZONE_EDGE_NORM;
          const safeEdgeY = fh * SAFE_ZONE_EDGE_NORM;

          let nextSX = s0x;
          let nextSY = s0y;

          let centerX = false;
          let centerY = false;
          let safeLeft = false;
          let safeRight = false;
          let safeTop = false;
          let safeBottom = false;
          let edgeLeft = false;
          let edgeRight = false;
          let edgeTop = false;
          let edgeBottom = false;
          let snappedAspect = false;

          if (dirX !== 0 && dirY === 0 && isTextOverlay) {
            // Text / Caption horizontal edge drag -> reflow text wrap box width without stretching glyphs!
            const startWrapPx = fw * startBoxWidthNormSV.value;
            const deltaWrapPx = (dirX * localDx * 2) / Math.max(0.25, s0x);
            const nextNorm = Math.max(
              0.22,
              Math.min(0.95, (startWrapPx + deltaWrapPx) / Math.max(80, fw)),
            );
            boxWidthNormSV.value = nextNorm;
            scheduleOnRN(handleLiveBoxWidth, Number(nextNorm.toFixed(2)));
            scheduleOnRN(handleEmitHud, `WIDTH ${Math.round(nextNorm * 100)}%`);
            return;
          }

          if (dirX !== 0 && dirY === 0) {
            // Horizontal edge handle (Left or Right) -> free width resize anchored at opposite edge
            nextSX = clampScaleWorklet((w0 + dirX * localDx) / bw);

            // Magnetic snap back to 1:1 uniform ratio when close to current vertical scale
            if (
              Math.abs(s0x - s0y) > 0.015 &&
              Math.abs(nextSX - s0y) <= SNAP_RATIO_THRESHOLD
            ) {
              nextSX = s0y;
              snappedAspect = true;
            } else if (unrotated) {
              const anchorX = startTxSV.value - dirX * (w0 / 2);
              const movingX = anchorX + dirX * (nextSX * bw);
              if (Math.abs(movingX) <= SNAP_THRESHOLD_PX) {
                nextSX = clampScaleWorklet((dirX * (0 - anchorX)) / bw);
                centerX = true;
              } else if (Math.abs(movingX + safeEdgeX) <= SNAP_THRESHOLD_PX) {
                nextSX = clampScaleWorklet((dirX * (-safeEdgeX - anchorX)) / bw);
                safeLeft = true;
              } else if (Math.abs(movingX - safeEdgeX) <= SNAP_THRESHOLD_PX) {
                nextSX = clampScaleWorklet((dirX * (safeEdgeX - anchorX)) / bw);
                safeRight = true;
              } else if (Math.abs(movingX + fw / 2) <= SNAP_THRESHOLD_PX) {
                nextSX = clampScaleWorklet((dirX * (-fw / 2 - anchorX)) / bw);
                edgeLeft = true;
              } else if (Math.abs(movingX - fw / 2) <= SNAP_THRESHOLD_PX) {
                nextSX = clampScaleWorklet((dirX * (fw / 2 - anchorX)) / bw);
                edgeRight = true;
              }
            }
          } else if (dirY !== 0 && dirX === 0) {
            // Vertical edge handle (Top or Bottom) -> free height resize anchored at opposite edge
            nextSY = clampScaleWorklet((h0 + dirY * localDy) / bh);

            if (
              Math.abs(s0y - s0x) > 0.015 &&
              Math.abs(nextSY - s0x) <= SNAP_RATIO_THRESHOLD
            ) {
              nextSY = s0x;
              snappedAspect = true;
            } else if (unrotated) {
              const anchorY = startTySV.value - dirY * (h0 / 2);
              const movingY = anchorY + dirY * (nextSY * bh);
              if (Math.abs(movingY) <= SNAP_THRESHOLD_PX) {
                nextSY = clampScaleWorklet((dirY * (0 - anchorY)) / bh);
                centerY = true;
              } else if (Math.abs(movingY + safeEdgeY) <= SNAP_THRESHOLD_PX) {
                nextSY = clampScaleWorklet((dirY * (-safeEdgeY - anchorY)) / bh);
                safeTop = true;
              } else if (Math.abs(movingY - safeEdgeY) <= SNAP_THRESHOLD_PX) {
                nextSY = clampScaleWorklet((dirY * (safeEdgeY - anchorY)) / bh);
                safeBottom = true;
              } else if (Math.abs(movingY + fh / 2) <= SNAP_THRESHOLD_PX) {
                nextSY = clampScaleWorklet((dirY * (-fh / 2 - anchorY)) / bh);
                edgeTop = true;
              } else if (Math.abs(movingY - fh / 2) <= SNAP_THRESHOLD_PX) {
                nextSY = clampScaleWorklet((dirY * (fh / 2 - anchorY)) / bh);
                edgeBottom = true;
              }
            }
          } else {
            // Corner handle -> proportional resize anchored at the opposite corner
            const diag0 = Math.max(16, Math.sqrt(w0 * w0 + h0 * h0));
            const ux = (dirX * w0) / diag0;
            const uy = (dirY * h0) / diag0;
            const proj = localDx * ux + localDy * uy;
            const minR = Math.max(
              MIN_OVERLAY_SCALE / Math.max(0.05, s0x),
              MIN_OVERLAY_SCALE / Math.max(0.05, s0y),
            );
            const maxR = Math.min(
              MAX_OVERLAY_SCALE / Math.max(0.05, s0x),
              MAX_OVERLAY_SCALE / Math.max(0.05, s0y),
            );
            let ratio = Math.max(minR, Math.min(maxR, (diag0 + proj) / diag0));

            if (unrotated) {
              const anchorX = startTxSV.value - dirX * (w0 / 2);
              const anchorY = startTySV.value - dirY * (h0 / 2);
              const candX = anchorX + dirX * (w0 * ratio);
              const candY = anchorY + dirY * (h0 * ratio);

              if (Math.abs(candX + safeEdgeX) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirX * (-safeEdgeX - anchorX)) / w0),
                );
                safeLeft = true;
              } else if (Math.abs(candX - safeEdgeX) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirX * (safeEdgeX - anchorX)) / w0),
                );
                safeRight = true;
              } else if (Math.abs(candX + fw / 2) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirX * (-fw / 2 - anchorX)) / w0),
                );
                edgeLeft = true;
              } else if (Math.abs(candX - fw / 2) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirX * (fw / 2 - anchorX)) / w0),
                );
                edgeRight = true;
              } else if (Math.abs(candY + safeEdgeY) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirY * (-safeEdgeY - anchorY)) / h0),
                );
                safeTop = true;
              } else if (Math.abs(candY - safeEdgeY) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirY * (safeEdgeY - anchorY)) / h0),
                );
                safeBottom = true;
              } else if (Math.abs(candY + fh / 2) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirY * (-fh / 2 - anchorY)) / h0),
                );
                edgeTop = true;
              } else if (Math.abs(candY - fh / 2) <= SNAP_THRESHOLD_PX) {
                ratio = Math.max(
                  minR,
                  Math.min(maxR, (dirY * (fh / 2 - anchorY)) / h0),
                );
                edgeBottom = true;
              }
            }

            nextSX = s0x * ratio;
            nextSY = s0y * ratio;
          }

          // Anchor the opposite edge/corner in rotated screen space
          const dW = (nextSX - s0x) * bw;
          const dH = (nextSY - s0y) * bh;
          const localShiftX = (dirX * dW) / 2;
          const localShiftY = (dirY * dH) / 2;
          const maxX = fw * MAX_OVERLAY_OFFSET_NORM;
          const maxY = fh * MAX_OVERLAY_OFFSET_NORM;

          const nextTx = Math.max(
            -maxX,
            Math.min(
              maxX,
              startTxSV.value + localShiftX * cos - localShiftY * sin,
            ),
          );
          const nextTy = Math.max(
            -maxY,
            Math.min(
              maxY,
              startTySV.value + localShiftX * sin + localShiftY * cos,
            ),
          );

          scaleXSV.value = nextSX;
          scaleYSV.value = nextSY;
          txSV.value = nextTx;
          tySV.value = nextTy;

          if (snappedAspect && lastAspectSnappedSV.value === 0) {
            lastAspectSnappedSV.value = 1;
            scheduleOnRN(triggerHapticTick, 30);
          } else if (!snappedAspect) {
            lastAspectSnappedSV.value = 0;
          }

          const snapCount =
            (centerX ? 1 : 0) +
            (centerY ? 1 : 0) +
            (safeLeft ? 1 : 0) +
            (safeRight ? 1 : 0) +
            (safeTop ? 1 : 0) +
            (safeBottom ? 1 : 0) +
            (edgeLeft ? 1 : 0) +
            (edgeRight ? 1 : 0) +
            (edgeTop ? 1 : 0) +
            (edgeBottom ? 1 : 0);
          const snapKey = `r:${centerX ? 1 : 0}${centerY ? 1 : 0}${safeLeft ? 1 : 0}${safeRight ? 1 : 0}${safeTop ? 1 : 0}${safeBottom ? 1 : 0}${edgeLeft ? 1 : 0}${edgeRight ? 1 : 0}${edgeTop ? 1 : 0}${edgeBottom ? 1 : 0}`;

          if (snapKey !== lastSnapKeySV.value) {
            const newlySnapped = snapCount > lastSnapCountSV.value;
            lastSnapKeySV.value = snapKey;
            lastSnapCountSV.value = snapCount;
            scheduleOnRN(
              handleEmitSnap,
              {
                isDragging: false,
                isResizing: true,
                centerX,
                centerY,
                safeLeft,
                safeRight,
                safeTop,
                safeBottom,
                edgeLeft,
                edgeRight,
                edgeTop,
                edgeBottom,
              },
              newlySnapped,
            );
          }

          const pctX = Math.round(nextSX * 100);
          const pctY = Math.round(nextSY * 100);
          if (snappedAspect) {
            scheduleOnRN(handleEmitHud, `1:1 · ${pctX}%`);
          } else if (dirX !== 0 && dirY !== 0 && Math.abs(nextSX - nextSY) < 0.02) {
            scheduleOnRN(handleEmitHud, `${pctX}%`);
          } else {
            scheduleOnRN(handleEmitHud, `W ${pctX}% · H ${pctY}%`);
          }
        })
        .onFinalize(() => {
          'worklet';
          if (activeGestureCountSV.value <= 0) {
            return;
          }
          activeGestureCountSV.value -= 1;
          if (activeGestureCountSV.value === 0) {
            scheduleOnRN(
              handleCommit,
              txSV.value,
              tySV.value,
              scaleXSV.value,
              scaleYSV.value,
              rotSV.value,
              boxWidthNormSV.value,
            );
          }
        }),
    [
      activeGestureCountSV,
      baseHSV,
      baseWSV,
      boxWidthNormSV,
      frameHSV,
      frameWSV,
      handleCommit,
      handleEmitHud,
      handleEmitSnap,
      handleLiveBoxWidth,
      handleSetActiveHandle,
      interactive,
      isSelected,
      isTextOverlay,
      lastAspectSnappedSV,
      lastSnapCountSV,
      lastSnapKeySV,
      onCommitTransform,
      rotSV,
      scaleXSV,
      scaleYSV,
      startBoxWidthNormSV,
      startScaleXSV,
      startScaleYSV,
      startTxSV,
      startTySV,
      txSV,
      tySV,
    ],
  );

  // Build all 8 independent resize handle gestures + bottom-center rotate handle gesture
  const handleTL = useMemo(
    () => createResizeHandleGesture('tl', -1, -1),
    [createResizeHandleGesture],
  );
  const handleTR = useMemo(
    () => createResizeHandleGesture('tr', 1, -1),
    [createResizeHandleGesture],
  );
  const handleBL = useMemo(
    () => createResizeHandleGesture('bl', -1, 1),
    [createResizeHandleGesture],
  );
  const handleBR = useMemo(
    () => createResizeHandleGesture('br', 1, 1),
    [createResizeHandleGesture],
  );
  const handleLeft = useMemo(
    () => createResizeHandleGesture('left', -1, 0),
    [createResizeHandleGesture],
  );
  const handleRight = useMemo(
    () => createResizeHandleGesture('right', 1, 0),
    [createResizeHandleGesture],
  );
  const handleTop = useMemo(
    () => createResizeHandleGesture('top', 0, -1),
    [createResizeHandleGesture],
  );
  const handleBottom = useMemo(
    () => createResizeHandleGesture('bottom', 0, 1),
    [createResizeHandleGesture],
  );

  // Dedicated 1-finger bottom-center stem handle for smooth 360° rotation
  const rotateStemGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(interactive && isSelected && Boolean(onCommitTransform))
        .minPointers(1)
        .maxPointers(1)
        .minDistance(1)
        .onStart(() => {
          'worklet';
          activeGestureCountSV.value += 1;
          startRotSV.value = rotSV.value;
          lastSnapRotSV.value = -1;
          const visualHalfH = (baseHSV.value * scaleYSV.value) / 2;
          rotateRadiusSV.value = Math.max(36, visualHalfH + 24);
          rotateStartAngleSV.value = (rotSV.value * Math.PI) / 180 + Math.PI / 2;
          scheduleOnRN(handleSetActiveHandle, 'rotate');
          scheduleOnRN(triggerHapticSelection);
        })
        .onUpdate(event => {
          'worklet';
          const r = rotateRadiusSV.value;
          const initAngle = rotateStartAngleSV.value;
          const vx = Math.cos(initAngle) * r + event.translationX;
          const vy = Math.sin(initAngle) * r + event.translationY;
          const curAngle = Math.atan2(vy, vx);
          const deltaDeg = ((curAngle - initAngle) * 180) / Math.PI;
          const { angle, snappedAnchor } = snapAngle360Worklet(
            startRotSV.value + deltaDeg,
          );
          rotSV.value = angle;

          if (snappedAnchor >= 0 && snappedAnchor !== lastSnapRotSV.value) {
            lastSnapRotSV.value = snappedAnchor;
            scheduleOnRN(triggerHapticTick, 30);
          } else if (snappedAnchor < 0) {
            lastSnapRotSV.value = -1;
          }

          scheduleOnRN(
            handleEmitHud,
            snappedAnchor >= 0
              ? `${Math.round(angle)}° SNAP`
              : `${Math.round(angle)}°`,
          );
        })
        .onFinalize(() => {
          'worklet';
          if (activeGestureCountSV.value <= 0) {
            return;
          }
          activeGestureCountSV.value -= 1;
          if (activeGestureCountSV.value === 0) {
            scheduleOnRN(
              handleCommit,
              txSV.value,
              tySV.value,
              scaleXSV.value,
              scaleYSV.value,
              rotSV.value,
            );
          }
        }),
    [
      activeGestureCountSV,
      baseHSV,
      handleCommit,
      handleEmitHud,
      handleSetActiveHandle,
      interactive,
      isSelected,
      lastSnapRotSV,
      onCommitTransform,
      rotSV,
      rotateRadiusSV,
      rotateStartAngleSV,
      scaleXSV,
      scaleYSV,
      startRotSV,
      txSV,
      tySV,
    ],
  );

  const chromePad = showChrome ? CHROME_PAD : 0;

  // Outer wrapper carries position, rotation, and un-distorted exact visual bounding box + symmetric touch gutter
  const outerBoxAnimatedStyle = useAnimatedStyle(() => {
    const visualW = Math.max(28, baseWSV.value * scaleXSV.value);
    const visualH = Math.max(24, baseHSV.value * scaleYSV.value);
    return {
      opacity,
      width: visualW + chromePad * 2,
      height: visualH + chromePad * 2,
      transform: [
        { translateX: txSV.value },
        { translateY: tySV.value },
        { rotate: `${rotSV.value}deg` },
      ],
    };
  }, [chromePad, opacity]);

  // Inner content applies GPU scaleX / scaleY independently so handles, border & HUD stay razor-sharp
  const contentScaleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: scaleXSV.value }, { scaleY: scaleYSV.value }],
  }));

  const isTransformed =
    Math.abs(posX) > 0.01 ||
    Math.abs(posY) > 0.01 ||
    Math.abs(initialScaleX - 1) > 0.02 ||
    Math.abs(initialScaleY - 1) > 0.02 ||
    normalizeDegrees360(rotDeg || 0) !== 0;

  const renderSelectionChrome = () => {
    if (!showChrome) {
      return null;
    }
    const canResize = Boolean(onCommitTransform);

    return (
      <>
        {/* Top Floating Action Bar / Live Dimension & Snap HUD (inside top gutter) */}
        <View pointerEvents="box-none" style={styles.topFloatingSlot}>
          {gestureHud ? (
            <View pointerEvents="none" style={styles.hudPill}>
              <Text style={styles.hudPillText}>{gestureHud}</Text>
            </View>
          ) : (
            <View style={styles.actionPill}>
              {isTextOverlay && onRequestEditText ? (
                <Pressable
                  testID={`canvas-overlay-edit-${overlay.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit text for ${overlay.displayName}`}
                  hitSlop={6}
                  onPress={() => {
                    triggerHapticSelection();
                    onRequestEditText(overlay.id);
                  }}
                  style={styles.actionPillBtn}>
                  <AppIcon name="edit" size={11} color="#FFFFFF" />
                </Pressable>
              ) : null}
              {isTransformed && onCommitTransform ? (
                <Pressable
                  testID={`canvas-overlay-reset-${overlay.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Reset transform for ${overlay.displayName}`}
                  hitSlop={6}
                  onPress={handleResetTransform}
                  style={styles.actionPillBtn}>
                  <AppIcon name="rotate" size={11} color="#FFFFFF" />
                </Pressable>
              ) : null}
              {onDelete ? (
                <Pressable
                  testID={`canvas-overlay-delete-${overlay.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${overlay.displayName}`}
                  hitSlop={6}
                  onPress={() => {
                    triggerHapticImpact();
                    onDelete(overlay.id);
                  }}
                  style={[styles.actionPillBtn, styles.actionPillBtnDanger]}>
                  <AppIcon name="close" size={11} color="#FFFFFF" />
                </Pressable>
              ) : null}
            </View>
          )}
        </View>

        {/* Crisp Dashed Selection Frame (inset by CHROME_PAD) */}
        <View pointerEvents="none" style={styles.selectionFrame} />

        {/* 4 EDGE HANDLES: Free Horizontal (Left / Right) & Vertical (Top / Bottom) Resize */}
        {canResize ? (
          <>
            <GestureDetector gesture={handleLeft}>
              <View
                testID={`canvas-overlay-handle-left-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag left edge to resize ${overlay.displayName} horizontally`}
                hitSlop={10}
                style={[styles.edgeHitVertical, styles.edgeLeftPos]}>
                <View
                  style={[
                    styles.edgePillVertical,
                    activeHandle === 'left' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleRight}>
              <View
                testID={`canvas-overlay-handle-right-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag right edge to resize ${overlay.displayName} horizontally`}
                hitSlop={10}
                style={[styles.edgeHitVertical, styles.edgeRightPos]}>
                <View
                  style={[
                    styles.edgePillVertical,
                    activeHandle === 'right' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleTop}>
              <View
                testID={`canvas-overlay-handle-top-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag top edge to resize ${overlay.displayName} vertically`}
                hitSlop={10}
                style={[styles.edgeHitHorizontal, styles.edgeTopPos]}>
                <View
                  style={[
                    styles.edgePillHorizontal,
                    activeHandle === 'top' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleBottom}>
              <View
                testID={`canvas-overlay-handle-bottom-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag bottom edge to resize ${overlay.displayName} vertically`}
                hitSlop={10}
                style={[styles.edgeHitHorizontal, styles.edgeBottomPos]}>
                <View
                  style={[
                    styles.edgePillHorizontal,
                    activeHandle === 'bottom' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            {/* 4 CORNER HANDLES: Smooth Proportional Resize Anchored at Opposite Corner */}
            <GestureDetector gesture={handleTL}>
              <View
                testID={`canvas-overlay-handle-tl-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag top-left corner to resize ${overlay.displayName} proportionally`}
                hitSlop={10}
                style={[styles.cornerHit, styles.cornerTLPos]}>
                <View
                  style={[
                    styles.cornerKnob,
                    activeHandle === 'tl' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleTR}>
              <View
                testID={`canvas-overlay-handle-tr-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag top-right corner to resize ${overlay.displayName} proportionally`}
                hitSlop={10}
                style={[styles.cornerHit, styles.cornerTRPos]}>
                <View
                  style={[
                    styles.cornerKnob,
                    activeHandle === 'tr' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleBL}>
              <View
                testID={`canvas-overlay-handle-bl-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag bottom-left corner to resize ${overlay.displayName} proportionally`}
                hitSlop={10}
                style={[styles.cornerHit, styles.cornerBLPos]}>
                <View
                  style={[
                    styles.cornerKnob,
                    activeHandle === 'bl' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            <GestureDetector gesture={handleBR}>
              <View
                testID={`canvas-overlay-transform-handle-${overlay.id}`}
                accessibilityRole="adjustable"
                accessibilityLabel={`Drag bottom-right corner to resize ${overlay.displayName} proportionally`}
                hitSlop={10}
                style={[styles.cornerHit, styles.cornerBRPos]}>
                <View
                  style={[
                    styles.cornerKnob,
                    styles.cornerKnobPrimary,
                    activeHandle === 'br' && styles.handleActive,
                  ]}
                />
              </View>
            </GestureDetector>

            {/* Bottom-Center Stem Rotate Handle (inside bottom gutter) */}
            <View pointerEvents="box-none" style={styles.rotateSlot}>
              <View pointerEvents="none" style={styles.rotateStem} />
              <GestureDetector gesture={rotateStemGesture}>
                <View
                  testID={`canvas-overlay-rotate-handle-${overlay.id}`}
                  accessibilityRole="adjustable"
                  accessibilityLabel={`Drag to rotate ${overlay.displayName} 360 degrees`}
                  hitSlop={10}
                  style={[
                    styles.rotateKnob,
                    activeHandle === 'rotate' && styles.handleActive,
                  ]}>
                  <AppIcon
                    name="rotate"
                    size={11}
                    color={activeHandle === 'rotate' ? '#FFFFFF' : colors.primary}
                  />
                </View>
              </GestureDetector>
            </View>
          </>
        ) : null}
      </>
    );
  };

  // Canonical canvas-height-relative typography matching TextLivePreview & native Media3 export
  const pxPerUnit = safeH / 360;
  const maxTextBoxW = Number(
    (safeW * (isTextOverlay ? liveBoxWidthNorm : 0.88)).toFixed(2),
  );

  const textLayoutFingerprint = useMemo(() => {
    if (!textStyle || isSticker || isPipMedia) {
      return null;
    }
    return buildTextLayoutFingerprint({
      aspectRatio,
      textStyle: {
        content: textStyle.content ?? overlay.displayName,
        fontFamily: textStyle.fontFamily,
        fontSize: textStyle.fontSize,
        isBold: textStyle.isBold,
        isItalic: textStyle.isItalic,
        backgroundColor: textStyle.backgroundColor,
        strokeWidth: textStyle.strokeWidth,
        letterSpacing: textStyle.letterSpacing,
        boxWidthNorm: liveBoxWidthNorm,
      },
    });
  }, [
    aspectRatio,
    isPipMedia,
    isSticker,
    liveBoxWidthNorm,
    overlay.displayName,
    textStyle,
  ]);

  const handleTextLayout = useCallback(
    (event: TextLayoutEvent) => {
      if (!textLayoutFingerprint) {
        return;
      }
      const rawLines = event.nativeEvent.lines;
      if (!rawLines || rawLines.length === 0) {
        return;
      }
      const sanitized = rawLines.map(line =>
        line.text.replace(/\r?\n$/, '').replace(/[ \t]+$/, ''),
      );
      setCachedTextLines(overlay.id, textLayoutFingerprint, sanitized);
    },
    [overlay.id, textLayoutFingerprint],
  );

  const renderContent = () => {
    if (isPipMedia) {
      const pipLocalMs = Math.max(
        overlay.sourceStartMs,
        Math.min(
          Math.max(overlay.sourceStartMs, overlay.sourceEndMs),
          overlay.sourceStartMs +
            Math.max(0, playheadMs - overlay.timelineStartMs) *
              (overlay.playbackSpeed || 1),
        ),
      );
      return (
        <View
          style={[
            styles.pipInner,
            { width: basePipW, height: basePipH },
          ]}>
          {isPipVideo && overlay.mediaSourceUri ? (
            <>
              {overlay.thumbnailUri ? (
                <Image
                  source={{ uri: overlay.thumbnailUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              ) : null}
              <NativeVideoSurface
                active={isActive}
                sourceUri={overlay.mediaSourceUri}
                paused={!isPlaying || !isActive}
                seekPositionMs={pipLocalMs}
                volume={overlay.isMuted ? 0 : overlay.volume}
                playbackSpeed={overlay.playbackSpeed || 1}
                style={StyleSheet.absoluteFill}
              />
            </>
          ) : overlay.thumbnailUri || overlay.mediaSourceUri ? (
            <Image
              source={{
                uri:
                  overlay.thumbnailUri ?? overlay.mediaSourceUri ?? undefined,
              }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.pipFallback}>
              <AppIcon name="pip" size={16} color="#FFFFFF" />
            </View>
          )}
        </View>
      );
    }

    if (isSticker) {
      const isEmoji = overlay.stickerCategory === 'emoji';
      const stickerBg =
        textStyle?.backgroundColor &&
        textStyle.backgroundColor !== 'transparent'
          ? textStyle.backgroundColor
          : undefined;
      const stickerFontSize = Math.max(
        10,
        Math.round((isEmoji ? 34 : 14) * pxPerUnit),
      );
      const stickerPadH = Math.round(10 * pxPerUnit);
      const stickerPadV = Math.round(4 * pxPerUnit);
      return (
        <View
          onLayout={handleContentLayout}
          style={[
            { maxWidth: maxTextBoxW },
            !isEmoji && styles.stickerBadge,
            !isEmoji && {
              paddingHorizontal: stickerPadH,
              paddingVertical: stickerPadV,
            },
            !isEmoji && stickerBg ? { backgroundColor: stickerBg } : null,
          ]}>
          <Text
            allowFontScaling={false}
            style={[
              styles.overlayText,
              !isEmoji && styles.stickerTextSpacing,
              {
                fontSize: stickerFontSize,
                lineHeight: Number((stickerFontSize * 1.2).toFixed(2)),
                color: textStyle?.color ?? '#FFFFFF',
              },
            ]}>
            {textStyle?.content ?? overlay.displayName}
          </Text>
        </View>
      );
    }

    // Text, Captions, & Generic Overlay Objects
    const hasBg = Boolean(
      textStyle?.backgroundColor &&
        textStyle.backgroundColor !== 'transparent',
    );
    const hasStroke = Boolean(
      textStyle?.strokeColor && (textStyle.strokeWidth ?? 0) > 0,
    );
    const fontSize = Math.max(
      9,
      Number(((textStyle?.fontSize ?? 22) * pxPerUnit).toFixed(2)),
    );
    const lineHeightMult = Math.max(
      0.85,
      Math.min(
        2.2,
        textStyle?.lineHeightMultiplier ?? DEFAULT_LINE_HEIGHT_MULTIPLIER,
      ),
    );
    const lineHeight = Number((fontSize * lineHeightMult).toFixed(2));
    const letterSpacingPx = Number(
      ((textStyle?.letterSpacing ?? 0) * pxPerUnit).toFixed(2),
    );
    const pillPadH = Number((10 * pxPerUnit).toFixed(2));
    const pillPadV = Number((4 * pxPerUnit).toFixed(2));
    const pillRadius = Number((6 * pxPerUnit).toFixed(2));
    const scaledStrokeW = hasStroke
      ? Math.max(
          1,
          Number(((textStyle?.strokeWidth ?? 1.5) * pxPerUnit).toFixed(1)),
        )
      : 0;

    const dynamicTextStyle = {
      color: textStyle?.color ?? '#FFFFFF',
      fontSize,
      lineHeight,
      letterSpacing: letterSpacingPx,
      fontFamily:
        textStyle?.fontFamily && textStyle.fontFamily !== 'System'
          ? textStyle.fontFamily
          : undefined,
      textAlign: textStyle?.alignment ?? 'center',
      textShadowColor: hasStroke
        ? textStyle?.strokeColor ?? 'rgba(0, 0, 0, 0.85)'
        : 'rgba(0, 0, 0, 0.75)',
      textShadowRadius: hasStroke
        ? Math.max(2, scaledStrokeW * 2.2)
        : Math.max(1.5, 3 * pxPerUnit),
    } as const;

    return (
      <View
        onLayout={handleContentLayout}
        style={[
          { maxWidth: maxTextBoxW },
          hasBg && {
            backgroundColor: textStyle?.backgroundColor ?? undefined,
            paddingHorizontal: pillPadH,
            paddingVertical: pillPadV,
            borderRadius: pillRadius,
          },
          !hasBg &&
            hasStroke && {
              paddingHorizontal: Number((6 * pxPerUnit).toFixed(2)),
              paddingVertical: Number((3 * pxPerUnit).toFixed(2)),
              borderRadius: pillRadius,
            },
          !hasBg &&
            !hasStroke && {
              paddingHorizontal: Number((4 * pxPerUnit).toFixed(2)),
              paddingVertical: Number((2 * pxPerUnit).toFixed(2)),
            },
          hasStroke && {
            borderWidth: scaledStrokeW,
            borderColor: textStyle?.strokeColor,
          },
        ]}>
        <Text
          allowFontScaling={false}
          onTextLayout={handleTextLayout}
          style={[
            styles.overlayText,
            textStyle?.isBold === false && styles.overlayTextRegular,
            textStyle?.isItalic && styles.overlayTextItalic,
            dynamicTextStyle,
          ]}>
          {textStyle?.content ?? overlay.displayName}
        </Text>
      </View>
    );
  };

  const a11yLabel = isPipMedia
    ? `PiP ${isPipVideo ? 'video' : 'image'} ${overlay.displayName}. Drag body to move, edges to resize horizontally or vertically, corners to resize proportionally.`
    : isSticker
      ? `Sticker ${overlay.displayName}. Drag body to move, edges or corners to resize.`
      : `Overlay ${textStyle?.content ?? overlay.displayName}. Drag body to move, edges or corners to resize.`;

  return (
    <Animated.View
      testID={`canvas-overlay-${overlay.id}`}
      pointerEvents={showChrome ? 'box-none' : 'auto'}
      style={[
        styles.outerBox,
        isPipMedia ? styles.zPip : styles.zText,
        showChrome && styles.zSelected,
        outerBoxAnimatedStyle,
      ]}>
      {/* Body Gesture Surface (independent sibling of resize handles for zero touch conflict) */}
      <GestureDetector gesture={composedBodyGesture}>
        <Animated.View
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={[
            styles.bodySurface,
            {
              top: chromePad,
              right: chromePad,
              bottom: chromePad,
              left: chromePad,
            },
          ]}>
          <Animated.View
            style={[
              styles.contentStage,
              { width: isPipMedia ? basePipW : maxTextBoxW },
              contentScaleAnimatedStyle,
            ]}>
            {renderContent()}
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {/* Selection Border, 4 Corner Handles, 4 Edge Pills, Rotate Stem & Floating Actions */}
      {renderSelectionChrome()}
    </Animated.View>
  );
}

export const InteractiveOverlayNode = React.memo(InteractiveOverlayNodeBase);

const HANDLE_HIT = 26;

const styles = StyleSheet.create({
  outerBox: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  zPip: {
    zIndex: 9,
  },
  zText: {
    zIndex: 10,
  },
  zSelected: {
    zIndex: 20,
  },
  bodySurface: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  contentStage: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionFrame: {
    position: 'absolute',
    top: CHROME_PAD,
    right: CHROME_PAD,
    bottom: CHROME_PAD,
    left: CHROME_PAD,
    borderWidth: 1.5,
    borderColor: colors.ochre,
    borderRadius: 4,
    backgroundColor: 'rgba(217, 119, 6, 0.06)',
  },
  pipInner: {
    borderRadius: radii.sm,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: '#191C1B',
  },
  pipFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 92, 85, 0.55)',
  },
  overlayText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  overlayTextRegular: {
    fontWeight: '400',
  },
  overlayTextItalic: {
    fontStyle: 'italic',
  },
  stickerBadge: {
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  stickerTextSpacing: {
    letterSpacing: 0.5,
  },

  // 4 Corner Handles (Proportional Resize)
  cornerHit: {
    position: 'absolute',
    width: HANDLE_HIT,
    height: HANDLE_HIT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  cornerTLPos: {
    top: CHROME_PAD - HANDLE_HIT / 2,
    left: CHROME_PAD - HANDLE_HIT / 2,
  },
  cornerTRPos: {
    top: CHROME_PAD - HANDLE_HIT / 2,
    right: CHROME_PAD - HANDLE_HIT / 2,
  },
  cornerBLPos: {
    bottom: CHROME_PAD - HANDLE_HIT / 2,
    left: CHROME_PAD - HANDLE_HIT / 2,
  },
  cornerBRPos: {
    bottom: CHROME_PAD - HANDLE_HIT / 2,
    right: CHROME_PAD - HANDLE_HIT / 2,
  },
  cornerKnob: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.primary,
    ...shadows.card,
  },
  cornerKnobPrimary: {
    borderColor: colors.ochre,
  },

  // 4 Edge Pill Handles (Horizontal & Vertical Free Resize)
  edgeHitVertical: {
    position: 'absolute',
    top: CHROME_PAD + 10,
    bottom: CHROME_PAD + 10,
    width: HANDLE_HIT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 28,
  },
  edgeLeftPos: {
    left: CHROME_PAD - HANDLE_HIT / 2,
  },
  edgeRightPos: {
    right: CHROME_PAD - HANDLE_HIT / 2,
  },
  edgePillVertical: {
    width: 5.5,
    height: 20,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    ...shadows.card,
  },
  edgeHitHorizontal: {
    position: 'absolute',
    left: CHROME_PAD + 10,
    right: CHROME_PAD + 10,
    height: HANDLE_HIT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 28,
  },
  edgeTopPos: {
    top: CHROME_PAD - HANDLE_HIT / 2,
  },
  edgeBottomPos: {
    bottom: CHROME_PAD - HANDLE_HIT / 2,
  },
  edgePillHorizontal: {
    width: 20,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    ...shadows.card,
  },
  handleActive: {
    backgroundColor: colors.ochre,
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.2 }],
  },

  // Bottom-Center Rotate Stem Handle
  rotateSlot: {
    position: 'absolute',
    bottom: 2,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 29,
  },
  rotateStem: {
    width: 1.5,
    height: 12,
    backgroundColor: colors.ochre,
  },
  rotateKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },

  // Top Floating Action Pill & Transform Readout HUD
  topFloatingSlot: {
    position: 'absolute',
    top: 4,
    left: -24,
    right: -24,
    alignItems: 'center',
    zIndex: 31,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(17, 20, 19, 0.86)',
    ...shadows.card,
  },
  actionPillBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillBtnDanger: {
    backgroundColor: colors.danger,
  },
  hudPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(17, 20, 19, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.55)',
  },
  hudPillText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
