import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, typography } from '../../../theme';
import { TimelineClip, Vec2 } from '../../../types';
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
import { NativeVideoSurface } from './NativeVideoSurface';

export interface OverlayTransformPatch {
  position?: Vec2;
  scale?: number;
  rotationDeg?: number;
}

interface InteractiveOverlayNodeProps {
  overlay: TimelineClip;
  frameW: number;
  frameH: number;
  posX: number;
  posY: number;
  rotDeg: number;
  scale: number;
  opacity: number;
  isSelected: boolean;
  isFullscreen: boolean;
  isPlaying?: boolean;
  isActive?: boolean;
  playheadMs?: number;
  onSelect?: (clipId: string) => void;
  onCommitTransform?: (clipId: string, patch: OverlayTransformPatch) => void;
  onDelete?: (clipId: string) => void;
  onSnapGuideChange?: (guides: CanvasSnapGuides) => void;
}

/**
 * Unified 60fps UI-thread gesture overlay supporting ALL overlay types
 * (text, captions, stickers, images, PiP videos, and custom objects) with:
 * - Free 1-finger drag & reposition with center + safe-zone magnetic snapping
 * - Simultaneous 2-finger pinch-to-resize (0.2x–4.0x) and 360° rotation
 * - 1-finger bottom-right corner handle for thumb resize & 360° rotation
 * - Double-tap or 1-tap corner button to reset transform, plus 1-tap delete
 */
function InteractiveOverlayNodeBase({
  overlay,
  frameW,
  frameH,
  posX,
  posY,
  rotDeg,
  scale,
  opacity,
  isSelected,
  isFullscreen,
  isPlaying = false,
  isActive = true,
  playheadMs = 0,
  onSelect,
  onCommitTransform,
  onDelete,
  onSnapGuideChange,
}: InteractiveOverlayNodeProps) {
  const safeW = Math.max(80, frameW);
  const safeH = Math.max(80, frameH);
  const isSticker = overlay.type === 'sticker';
  const isPipImage = overlay.type === 'image';
  const isPipVideo = overlay.type === 'video';
  const isPipMedia = isPipImage || isPipVideo;
  const textStyle = overlay.textStyle;
  const interactive = !isFullscreen && Boolean(onCommitTransform || onSelect);

  const [gestureHud, setGestureHud] = useState<string | null>(null);

  const txSV = useSharedValue(posX * safeW);
  const tySV = useSharedValue(posY * safeH);
  const scaleSV = useSharedValue(scale || 1);
  const rotSV = useSharedValue(normalizeDegrees360(rotDeg || 0));

  const startTxSV = useSharedValue(0);
  const startTySV = useSharedValue(0);
  const startScaleSV = useSharedValue(1);
  const startRotSV = useSharedValue(0);

  const cornerStartDistSV = useSharedValue(60);
  const cornerStartAngleSV = useSharedValue(0);

  const frameWSV = useSharedValue(safeW);
  const frameHSV = useSharedValue(safeH);
  const lastSnapMaskSV = useSharedValue(0);
  const lastSnapRotSV = useSharedValue(-1);
  const activeGestureCountSV = useSharedValue(0);

  useEffect(() => {
    frameWSV.value = safeW;
    frameHSV.value = safeH;
    if (activeGestureCountSV.value === 0) {
      txSV.value = posX * safeW;
      tySV.value = posY * safeH;
      scaleSV.value = scale || 1;
      rotSV.value = normalizeDegrees360(rotDeg || 0);
    }
  }, [
    activeGestureCountSV,
    frameHSV,
    frameWSV,
    posX,
    posY,
    rotDeg,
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
    onSelect?.(overlay.id);
  }, [onSelect, overlay.id]);

  const handleResetTransform = useCallback(() => {
    triggerHapticImpact();
    txSV.value = 0;
    tySV.value = 0;
    scaleSV.value = 1;
    rotSV.value = 0;
    onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
    setGestureHud(null);
    onCommitTransform?.(overlay.id, {
      position: { x: 0, y: 0 },
      scale: 1,
      rotationDeg: 0,
    });
  }, [
    onCommitTransform,
    onSnapGuideChange,
    overlay.id,
    rotSV,
    scaleSV,
    txSV,
    tySV,
  ]);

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

  const handleCommit = useCallback(
    (
      finalTx: number,
      finalTy: number,
      finalScale: number,
      finalRot: number,
    ) => {
      onSnapGuideChange?.(EMPTY_CANVAS_SNAP_GUIDES);
      setGestureHud(null);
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
      onCommitTransform(overlay.id, {
        position: {
          x: Number(nextPosX.toFixed(3)),
          y: Number(nextPosY.toFixed(3)),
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
    [onCommitTransform, onSnapGuideChange, overlay.id, safeH, safeW],
  );

  // Build all simultaneous body gestures inside one useMemo (never reusing workletized Gesture objects)
  const composedGesture = useMemo(() => {
    const doubleTap = Gesture.Tap()
      .enabled(interactive && Boolean(onCommitTransform))
      .numberOfTaps(2)
      .maxDuration(260)
      .onEnd((_event, success) => {
        'worklet';
        if (success) {
          scheduleOnRN(handleResetTransform);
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
        lastSnapMaskSV.value = 0;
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

        const mask =
          (centerX ? 1 : 0) |
          (centerY ? 2 : 0) |
          (safeLeft ? 4 : 0) |
          (safeRight ? 8 : 0) |
          (safeTop ? 16 : 0) |
          (safeBottom ? 32 : 0);

        if (mask !== lastSnapMaskSV.value) {
          const newlySnapped = (mask & ~lastSnapMaskSV.value) !== 0;
          lastSnapMaskSV.value = mask;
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
          if (centerX && centerY) {
            scheduleOnRN(handleEmitHud, 'CENTER');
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
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    const pinch = Gesture.Pinch()
      .enabled(interactive && Boolean(onCommitTransform))
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startScaleSV.value = scaleSV.value;
        scheduleOnRN(handleSelect);
      })
      .onUpdate(event => {
        'worklet';
        const nextScale = Math.max(
          MIN_OVERLAY_SCALE,
          Math.min(MAX_OVERLAY_SCALE, startScaleSV.value * event.scale),
        );
        scaleSV.value = nextScale;
        scheduleOnRN(
          handleEmitHud,
          `${Math.round(nextScale * 100)}% · ${Math.round(normalizeDegrees360(rotSV.value))}°`,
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
        scheduleOnRN(
          handleEmitHud,
          `${Math.round(scaleSV.value * 100)}% · ${Math.round(angle)}°`,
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

    return Gesture.Simultaneous(doubleTap, singleTap, pan, pinch, rotation);
  }, [
    activeGestureCountSV,
    frameHSV,
    frameWSV,
    handleCommit,
    handleEmitHud,
    handleEmitSnap,
    handleResetTransform,
    handleSelect,
    interactive,
    lastSnapMaskSV,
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

  // Dedicated 1-finger bottom-right corner handle for thumb resize & 360° rotation
  const cornerTransformGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(interactive && isSelected && Boolean(onCommitTransform))
        .minPointers(1)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          activeGestureCountSV.value += 1;
          startScaleSV.value = scaleSV.value;
          startRotSV.value = rotSV.value;
          lastSnapRotSV.value = -1;
          const baseRadius = Math.max(36, 48 * scaleSV.value);
          cornerStartDistSV.value = baseRadius;
          cornerStartAngleSV.value = (rotSV.value * Math.PI) / 180 + Math.PI / 4;
          scheduleOnRN(triggerHapticSelection);
        })
        .onUpdate(event => {
          'worklet';
          const baseR = cornerStartDistSV.value;
          const initAngle = cornerStartAngleSV.value;
          const vx = Math.cos(initAngle) * baseR + event.translationX;
          const vy = Math.sin(initAngle) * baseR + event.translationY;
          const dist = Math.max(12, Math.sqrt(vx * vx + vy * vy));
          const ratio = dist / Math.max(20, baseR);
          const nextScale = Math.max(
            MIN_OVERLAY_SCALE,
            Math.min(MAX_OVERLAY_SCALE, startScaleSV.value * ratio),
          );
          const curAngle = Math.atan2(vy, vx);
          const deltaDeg = ((curAngle - initAngle) * 180) / Math.PI;
          const { angle, snappedAnchor } = snapAngle360Worklet(
            startRotSV.value + deltaDeg,
          );

          scaleSV.value = nextScale;
          rotSV.value = angle;

          if (snappedAnchor >= 0 && snappedAnchor !== lastSnapRotSV.value) {
            lastSnapRotSV.value = snappedAnchor;
            scheduleOnRN(triggerHapticTick, 30);
          } else if (snappedAnchor < 0) {
            lastSnapRotSV.value = -1;
          }

          scheduleOnRN(
            handleEmitHud,
            `${Math.round(nextScale * 100)}% · ${Math.round(angle)}°`,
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
        }),
    [
      activeGestureCountSV,
      cornerStartAngleSV,
      cornerStartDistSV,
      handleCommit,
      handleEmitHud,
      interactive,
      isSelected,
      lastSnapRotSV,
      onCommitTransform,
      rotSV,
      scaleSV,
      startRotSV,
      startScaleSV,
      txSV,
      tySV,
    ],
  );

  const animatedNodeStyle = useAnimatedStyle(() => ({
    opacity,
    transform: [
      { translateX: txSV.value },
      { translateY: tySV.value },
      { scale: scaleSV.value },
      { rotate: `${rotSV.value}deg` },
    ],
  }));

  const isTransformed =
    Math.abs(posX) > 0.01 ||
    Math.abs(posY) > 0.01 ||
    Math.abs((scale || 1) - 1) > 0.02 ||
    normalizeDegrees360(rotDeg || 0) !== 0;

  const renderSelectionChrome = () =>
    isSelected && !isFullscreen ? (
      <>
        <View pointerEvents="none" style={styles.cornerDotBL} />
        {isTransformed && onCommitTransform ? (
          <Pressable
            testID={`canvas-overlay-reset-${overlay.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Reset transform for ${overlay.displayName}`}
            hitSlop={8}
            onPress={handleResetTransform}
            style={styles.resetCornerBtn}>
            <AppIcon name="rotate" size={9.5} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View pointerEvents="none" style={styles.cornerDotTL} />
        )}
        {onDelete ? (
          <Pressable
            testID={`canvas-overlay-delete-${overlay.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${overlay.displayName}`}
            hitSlop={8}
            onPress={() => {
              triggerHapticImpact();
              onDelete(overlay.id);
            }}
            style={styles.deleteCornerBtn}>
            <AppIcon name="close" size={10} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View pointerEvents="none" style={styles.cornerDotTR} />
        )}
        {onCommitTransform ? (
          <GestureDetector gesture={cornerTransformGesture}>
            <View
              testID={`canvas-overlay-transform-handle-${overlay.id}`}
              accessibilityRole="adjustable"
              accessibilityLabel={`Drag to resize and rotate ${overlay.displayName}`}
              hitSlop={10}
              style={styles.transformCornerBtn}>
              <AppIcon name="fullscreen" size={9.5} color="#FFFFFF" />
            </View>
          </GestureDetector>
        ) : (
          <View pointerEvents="none" style={styles.cornerDotBR} />
        )}
        {gestureHud ? (
          <View pointerEvents="none" style={styles.hudPill}>
            <Text style={styles.hudPillText}>{gestureHud}</Text>
          </View>
        ) : null}
      </>
    ) : null;

  // PiP Image & PiP Video Overlays (uniform GPU scale 0.2x–4.0x + 360° rotate + drag)
  if (isPipMedia) {
    const basePipW = Math.round(safeW * 0.44);
    const basePipH = Math.round(basePipW * 1.25);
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
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          testID={`canvas-overlay-${overlay.id}`}
          accessibilityRole="button"
          accessibilityLabel={`PiP ${isPipVideo ? 'video' : 'image'} ${overlay.displayName}. Drag, pinch, or rotate 360 degrees.`}
          style={[
            styles.pipWrap,
            { width: basePipW, height: basePipH },
            animatedNodeStyle,
            isSelected && !isFullscreen && styles.selectedBox,
          ]}>
          <View style={styles.pipInner}>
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
                    overlay.thumbnailUri ??
                    overlay.mediaSourceUri ??
                    undefined,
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
          {renderSelectionChrome()}
        </Animated.View>
      </GestureDetector>
    );
  }

  // Stickers, Emojis & Animated Badges
  if (isSticker) {
    const isEmoji = overlay.stickerCategory === 'emoji';
    const stickerBg =
      textStyle?.backgroundColor &&
      textStyle.backgroundColor !== 'transparent'
        ? textStyle.backgroundColor
        : undefined;
    return (
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          testID={`canvas-overlay-${overlay.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Sticker ${overlay.displayName}. Drag, pinch, or rotate 360 degrees.`}
          style={[
            styles.overlayNode,
            animatedNodeStyle,
            isSelected && !isFullscreen && styles.selectedBox,
          ]}>
          <View
            style={[
              !isEmoji && styles.stickerBadge,
              !isEmoji && stickerBg ? { backgroundColor: stickerBg } : null,
            ]}>
            <Text
              style={[
                styles.overlayText,
                isEmoji ? styles.emojiStickerText : styles.stickerTextSize,
                { color: textStyle?.color ?? '#FFFFFF' },
              ]}>
              {textStyle?.content ?? overlay.displayName}
            </Text>
          </View>
          {renderSelectionChrome()}
        </Animated.View>
      </GestureDetector>
    );
  }

  // Text, Captions, & Fallback Generic Overlay Objects
  const hasBg = Boolean(
    textStyle?.backgroundColor &&
      textStyle.backgroundColor !== 'transparent',
  );
  const fontSize = Math.max(
    11,
    Math.min(
      34,
      Math.round((textStyle?.fontSize ?? 22) * (isFullscreen ? 0.92 : 0.72)),
    ),
  );
  const dynamicTextStyle = {
    color: textStyle?.color ?? '#FFFFFF',
    fontSize,
    fontFamily:
      textStyle?.fontFamily && textStyle.fontFamily !== 'System'
        ? textStyle.fontFamily
        : undefined,
    textAlign: textStyle?.alignment ?? 'center',
    textShadowColor:
      textStyle?.strokeWidth && textStyle.strokeColor
        ? textStyle.strokeColor
        : 'rgba(0, 0, 0, 0.75)',
    textShadowRadius:
      textStyle?.strokeWidth && textStyle.strokeWidth > 0
        ? textStyle.strokeWidth * 2.4
        : 3,
  } as const;

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        testID={`canvas-overlay-${overlay.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Overlay ${textStyle?.content ?? overlay.displayName}. Drag, pinch, or rotate 360 degrees.`}
        style={[
          styles.overlayNode,
          animatedNodeStyle,
          isSelected && !isFullscreen && styles.selectedBox,
        ]}>
        <View
          style={[
            hasBg && styles.textBackgroundPill,
            hasBg && {
              backgroundColor: textStyle?.backgroundColor ?? undefined,
            },
          ]}>
          <Text
            style={[
              styles.overlayText,
              textStyle?.isBold === false && styles.overlayTextRegular,
              textStyle?.isItalic && styles.overlayTextItalic,
              dynamicTextStyle,
            ]}>
            {textStyle?.content ?? overlay.displayName}
          </Text>
        </View>
        {renderSelectionChrome()}
      </Animated.View>
    </GestureDetector>
  );
}

export const InteractiveOverlayNode = React.memo(InteractiveOverlayNodeBase);

const styles = StyleSheet.create({
  overlayNode: {
    position: 'absolute',
    maxWidth: '88%',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: radii.sm,
    zIndex: 10,
  },
  selectedBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.ochre,
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
  },
  pipWrap: {
    position: 'absolute',
    borderRadius: radii.sm,
    padding: 2,
    zIndex: 9,
  },
  pipInner: {
    flex: 1,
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
  textBackgroundPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.sm,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  stickerTextSize: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  emojiStickerText: {
    fontSize: 30,
  },
  cornerDotTL: {
    position: 'absolute',
    top: -3.5,
    left: -3.5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.ochre,
  },
  cornerDotTR: {
    position: 'absolute',
    top: -3.5,
    right: -3.5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.ochre,
  },
  cornerDotBL: {
    position: 'absolute',
    bottom: -3.5,
    left: -3.5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.ochre,
  },
  cornerDotBR: {
    position: 'absolute',
    bottom: -3.5,
    right: -3.5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.ochre,
  },
  resetCornerBtn: {
    position: 'absolute',
    top: -10,
    left: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  deleteCornerBtn: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  transformCornerBtn: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ochre,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  hudPill: {
    position: 'absolute',
    top: -26,
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(17, 20, 19, 0.88)',
  },
  hudPillText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
