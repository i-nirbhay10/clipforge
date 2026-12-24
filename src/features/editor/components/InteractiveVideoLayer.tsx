import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  triggerHapticImpact,
  triggerHapticSelection,
  triggerHapticTick,
} from '../../../utils';
import {
  CanvasSnapGuides,
  EMPTY_CANVAS_SNAP_GUIDES,
  MAX_OVERLAY_OFFSET_NORM,
  MAX_OVERLAY_SCALE,
  MIN_OVERLAY_SCALE,
  normalizeDegrees360,
  SAFE_ZONE_SNAP_NORM,
  SNAP_THRESHOLD_PX,
  snapAngle360Worklet,
} from '../utils/canvasSnap';
import { OverlayTransformPatch } from './InteractiveOverlayNode';

interface InteractiveVideoLayerProps {
  clipId: string;
  frameW: number;
  frameH: number;
  basePosX: number;
  basePosY: number;
  transTranslateX: number;
  scale: number;
  flipX: number;
  flipY: number;
  rotationDeg: number;
  opacity: number;
  enabled: boolean;
  containerStyle: StyleProp<ViewStyle>;
  onSelect?: (clipId: string) => void;
  onCommitTransform?: (clipId: string, patch: OverlayTransformPatch) => void;
  onSnapGuideChange?: (guides: CanvasSnapGuides) => void;
  children: React.ReactNode;
}

/**
 * Interactive 60fps UI-thread gesture wrapper for the active video/photo layer on
 * the preview canvas: supports drag, 2-finger pinch zoom (0.2x–4.0x), 360°
 * rotation, double-tap reset, and center + safe-zone magnetic snapping.
 */
function InteractiveVideoLayerBase({
  clipId,
  frameW,
  frameH,
  basePosX,
  basePosY,
  transTranslateX,
  scale,
  flipX,
  flipY,
  rotationDeg,
  opacity,
  enabled,
  containerStyle,
  onSelect,
  onCommitTransform,
  onSnapGuideChange,
  children,
}: InteractiveVideoLayerProps) {
  const safeW = Math.max(80, frameW);
  const safeH = Math.max(80, frameH);

  const txSV = useSharedValue(basePosX * safeW);
  const tySV = useSharedValue(basePosY * safeH);
  const scaleSV = useSharedValue(scale || 1);
  const rotSV = useSharedValue(normalizeDegrees360(rotationDeg || 0));

  const startTxSV = useSharedValue(0);
  const startTySV = useSharedValue(0);
  const startScaleSV = useSharedValue(1);
  const startRotSV = useSharedValue(0);

  const frameWSV = useSharedValue(safeW);
  const frameHSV = useSharedValue(safeH);
  const lastSnapKeySV = useSharedValue('');
  const lastSnapCountSV = useSharedValue(0);
  const lastSnapRotSV = useSharedValue(-1);
  const activeGestureCountSV = useSharedValue(0);

  useEffect(() => {
    frameWSV.value = safeW;
    frameHSV.value = safeH;
    if (activeGestureCountSV.value === 0) {
      txSV.value = basePosX * safeW;
      tySV.value = basePosY * safeH;
      scaleSV.value = scale || 1;
      rotSV.value = normalizeDegrees360(rotationDeg || 0);
    }
  }, [
    activeGestureCountSV,
    basePosX,
    basePosY,
    frameHSV,
    frameWSV,
    rotationDeg,
    rotSV,
    safeH,
    safeW,
    scale,
    scaleSV,
    txSV,
    tySV,
  ]);

  const handleSelect = useCallback(() => {
    triggerHapticSelection();
    onSelect?.(clipId);
  }, [clipId, onSelect]);

  const handleReset = useCallback(() => {
    triggerHapticImpact();
    txSV.value = 0;
    tySV.value = 0;
    scaleSV.value = 1;
    rotSV.value = 0;
    onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
    onCommitTransform?.(clipId, {
      position: { x: 0, y: 0 },
      scale: 1,
      rotationDeg: 0,
    });
  }, [clipId, onCommitTransform, onSnapGuideChange, rotSV, scaleSV, txSV, tySV]);

  const handleEmitSnap = useCallback(
    (guides: CanvasSnapGuides, haptic: boolean) => {
      if (haptic) {
        triggerHapticTick(30);
      }
      onSnapGuideChange?.(guides);
    },
    [onSnapGuideChange],
  );

  const handleCommit = useCallback(
    (
      finalTx: number,
      finalTy: number,
      finalScale: number,
      finalRot: number,
    ) => {
      onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
      if (!onCommitTransform) {
        return;
      }
      onCommitTransform(clipId, {
        position: {
          x: Number(
            Math.max(
              -MAX_OVERLAY_OFFSET_NORM,
              Math.min(MAX_OVERLAY_OFFSET_NORM, finalTx / safeW),
            ).toFixed(3),
          ),
          y: Number(
            Math.max(
              -MAX_OVERLAY_OFFSET_NORM,
              Math.min(MAX_OVERLAY_OFFSET_NORM, finalTy / safeH),
            ).toFixed(3),
          ),
        },
        scale: Number(
          Math.max(
            MIN_OVERLAY_SCALE,
            Math.min(MAX_OVERLAY_SCALE, finalScale),
          ).toFixed(2),
        ),
        rotationDeg: Math.round(normalizeDegrees360(finalRot)),
      });
    },
    [clipId, onCommitTransform, onSnapGuideChange, safeH, safeW],
  );

  const composedGesture = useMemo(() => {
    const doubleTap = Gesture.Tap()
      .enabled(enabled && Boolean(onCommitTransform))
      .numberOfTaps(2)
      .maxDuration(260)
      .onEnd((_event, success) => {
        'worklet';
        if (success) {
          scheduleOnRN(handleReset);
        }
      });

    const singleTap = Gesture.Tap()
      .enabled(enabled)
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
      .enabled(enabled && Boolean(onCommitTransform))
      .minDistance(6)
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
        const safeX = w * SAFE_ZONE_SNAP_NORM;
        const safeY = h * SAFE_ZONE_SNAP_NORM;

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

        if (Math.abs(nextX) <= SNAP_THRESHOLD_PX) {
          nextX = 0;
          centerX = true;
        } else if (Math.abs(nextX + safeX) <= SNAP_THRESHOLD_PX) {
          nextX = -safeX;
          safeLeft = true;
        } else if (Math.abs(nextX - safeX) <= SNAP_THRESHOLD_PX) {
          nextX = safeX;
          safeRight = true;
        }

        if (Math.abs(nextY) <= SNAP_THRESHOLD_PX) {
          nextY = 0;
          centerY = true;
        } else if (Math.abs(nextY + safeY) <= SNAP_THRESHOLD_PX) {
          nextY = -safeY;
          safeTop = true;
        } else if (Math.abs(nextY - safeY) <= SNAP_THRESHOLD_PX) {
          nextY = safeY;
          safeBottom = true;
        }

        txSV.value = nextX;
        tySV.value = nextY;

        const snapCount =
          (centerX ? 1 : 0) +
          (centerY ? 1 : 0) +
          (safeLeft ? 1 : 0) +
          (safeRight ? 1 : 0) +
          (safeTop ? 1 : 0) +
          (safeBottom ? 1 : 0);
        const snapKey = `${centerX ? 1 : 0}${centerY ? 1 : 0}${safeLeft ? 1 : 0}${safeRight ? 1 : 0}${safeTop ? 1 : 0}${safeBottom ? 1 : 0}`;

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
            },
            newlySnapped,
          );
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
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    const pinch = Gesture.Pinch()
      .enabled(enabled && Boolean(onCommitTransform))
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startScaleSV.value = scaleSV.value;
        scheduleOnRN(handleSelect);
      })
      .onUpdate(event => {
        'worklet';
        scaleSV.value = Math.max(
          MIN_OVERLAY_SCALE,
          Math.min(MAX_OVERLAY_SCALE, startScaleSV.value * event.scale),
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
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    const rotation = Gesture.Rotation()
      .enabled(enabled && Boolean(onCommitTransform))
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
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    return Gesture.Simultaneous(doubleTap, singleTap, pan, pinch, rotation);
  }, [
    activeGestureCountSV,
    enabled,
    frameHSV,
    frameWSV,
    handleCommit,
    handleEmitSnap,
    handleReset,
    handleSelect,
    lastSnapCountSV,
    lastSnapKeySV,
    lastSnapRotSV,
    onCommitTransform,
    rotSV,
    scaleSV,
    startRotSV,
    startScaleSV,
    startTxSV,
    startTySV,
    txSV,
    tySV,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity,
    transform: [
      { translateX: txSV.value + transTranslateX },
      { translateY: tySV.value },
      { scale: scaleSV.value },
      { scaleX: flipX },
      { scaleY: flipY },
      { rotate: `${rotSV.value}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        testID="preview-video-layer"
        style={[containerStyle, animatedStyle]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export const InteractiveVideoLayer = React.memo(InteractiveVideoLayerBase);
