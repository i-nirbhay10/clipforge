import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon } from '../../../components';
import {
  CanvasSnapGuides,
  EMPTY_CANVAS_SNAP_GUIDES,
  MAX_OVERLAY_OFFSET_NORM,
  MAX_OVERLAY_SCALE,
  MIN_OVERLAY_SCALE,
  NativeVideoSurface,
  normalizeDegrees360,
  SAFE_ZONE_INSET_RATIO,
  SAFE_ZONE_SNAP_NORM,
  SNAP_THRESHOLD_PX,
  snapAngle360Worklet,
} from '../../editor';
import { colors, radii, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';
import { triggerHapticImpact, triggerHapticTick } from '../../../utils';

interface TextLivePreviewProps {
  aspectRatio: AspectRatioPreset;
  activeVideoClip: TimelineClip | null;
  visibleTextClips: TimelineClip[];
  selectedTextClipId: string | null;
  playheadMs: number;
  animationTriggerKey: number;
  onSelectTextClip: (clipId: string) => void;
  onDragSelectedPosition: (x: number, y: number) => void;
  onTransformTextClip?: (
    clipId: string,
    patch: {
      position?: { x: number; y: number };
      scale?: number;
      rotationDeg?: number;
    },
  ) => void;
}

function getRatioMultiplier(preset: AspectRatioPreset): number {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '9:16':
    default:
      return 9 / 16;
  }
}

interface AnimatedOverlayItemProps {
  clip: TimelineClip;
  isSelected: boolean;
  canvasW: number;
  canvasH: number;
  animationTriggerKey: number;
  onSelectClip: (clipId: string) => void;
  onDragPosition: (x: number, y: number) => void;
  onTransformClip?: (
    clipId: string,
    patch: {
      position?: { x: number; y: number };
      scale?: number;
      rotationDeg?: number;
    },
  ) => void;
  onSnapGuidesChange: (guides: CanvasSnapGuides) => void;
}

const AnimatedOverlayItem = React.memo(function AnimatedOverlayItemImpl({
  clip,
  isSelected,
  canvasW,
  canvasH,
  animationTriggerKey,
  onSelectClip,
  onDragPosition,
  onTransformClip,
  onSnapGuidesChange,
}: AnimatedOverlayItemProps) {
  const safeW = Math.max(80, canvasW);
  const safeH = Math.max(80, canvasH);

  const animOpacity = useSharedValue(1);
  const animScale = useSharedValue(1);
  const animTranslateY = useSharedValue(0);

  const txSV = useSharedValue(clip.transform.position.x * safeW);
  const tySV = useSharedValue(clip.transform.position.y * safeH);
  const scaleSV = useSharedValue(clip.transform.scale || 1);
  const rotSV = useSharedValue(normalizeDegrees360(clip.transform.rotationDeg));

  const startTxSV = useSharedValue(0);
  const startTySV = useSharedValue(0);
  const startScaleSV = useSharedValue(1);
  const startRotSV = useSharedValue(0);
  const canvasWSV = useSharedValue(safeW);
  const canvasHSV = useSharedValue(safeH);
  const lastSnapMaskSV = useSharedValue(0);
  const lastSnapRotSV = useSharedValue(-1);
  const activeGestureCountSV = useSharedValue(0);

  const animationId = clip.textStyle?.animation ?? 'none';

  useEffect(() => {
    canvasWSV.value = safeW;
    canvasHSV.value = safeH;
    if (activeGestureCountSV.value === 0) {
      txSV.value = clip.transform.position.x * safeW;
      tySV.value = clip.transform.position.y * safeH;
      scaleSV.value = clip.transform.scale || 1;
      rotSV.value = normalizeDegrees360(clip.transform.rotationDeg);
    }
  }, [
    activeGestureCountSV,
    canvasHSV,
    canvasWSV,
    clip.transform.position.x,
    clip.transform.position.y,
    clip.transform.rotationDeg,
    clip.transform.scale,
    rotSV,
    safeH,
    safeW,
    scaleSV,
    txSV,
    tySV,
  ]);

  useEffect(() => {
    animOpacity.value = 1;
    animScale.value = 1;
    animTranslateY.value = 0;

    if (animationId === 'fade') {
      animOpacity.value = 0;
      animOpacity.value = withTiming(1, { duration: 650 });
    } else if (animationId === 'pop') {
      animScale.value = 0.65;
      animScale.value = withSpring(1, { damping: 12, stiffness: 220 });
    } else if (animationId === 'slideUp') {
      animOpacity.value = 0;
      animTranslateY.value = 24;
      animOpacity.value = withTiming(1, { duration: 480 });
      animTranslateY.value = withTiming(0, {
        duration: 480,
        easing: Easing.out(Easing.cubic),
      });
    } else if (animationId === 'bounce') {
      animTranslateY.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 380 }),
          withTiming(0, { duration: 380 }),
        ),
        2,
        true,
      );
    } else if (animationId === 'pulse') {
      animScale.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 550 }),
          withTiming(0.96, { duration: 550 }),
        ),
        2,
        true,
      );
    }
  }, [
    animOpacity,
    animScale,
    animTranslateY,
    animationId,
    animationTriggerKey,
  ]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: animOpacity.value,
    transform: [
      { translateX: txSV.value },
      { translateY: tySV.value + animTranslateY.value },
      { scale: scaleSV.value * animScale.value },
      { rotate: `${rotSV.value}deg` },
    ],
  }));

  const handleSelectWithHaptic = useCallback(() => {
    triggerHapticImpact();
    onSelectClip(clip.id);
  }, [clip.id, onSelectClip]);

  const handleEmitSnap = useCallback(
    (guides: CanvasSnapGuides, haptic: boolean) => {
      if (haptic) {
        triggerHapticTick(30);
      }
      onSnapGuidesChange(guides);
    },
    [onSnapGuidesChange],
  );

  const handleCommitTransform = useCallback(
    (
      finalTx: number,
      finalTy: number,
      finalScale: number,
      finalRot: number,
    ) => {
      onSnapGuidesChange(EMPTY_CANVAS_SNAP_GUIDES);
      const nextX = Number(
        Math.max(
          -MAX_OVERLAY_OFFSET_NORM,
          Math.min(MAX_OVERLAY_OFFSET_NORM, finalTx / safeW),
        ).toFixed(3),
      );
      const nextY = Number(
        Math.max(
          -MAX_OVERLAY_OFFSET_NORM,
          Math.min(MAX_OVERLAY_OFFSET_NORM, finalTy / safeH),
        ).toFixed(3),
      );
      if (onTransformClip) {
        onTransformClip(clip.id, {
          position: { x: nextX, y: nextY },
          scale: Number(
            Math.max(
              MIN_OVERLAY_SCALE,
              Math.min(MAX_OVERLAY_SCALE, finalScale),
            ).toFixed(2),
          ),
          rotationDeg: Math.round(normalizeDegrees360(finalRot)),
        });
      } else {
        onDragPosition(nextX, nextY);
      }
    },
    [
      clip.id,
      onDragPosition,
      onSnapGuidesChange,
      onTransformClip,
      safeH,
      safeW,
    ],
  );

  const composedGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minPointers(1)
      .maxPointers(2)
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startTxSV.value = txSV.value;
        startTySV.value = tySV.value;
        lastSnapMaskSV.value = 0;
        scheduleOnRN(handleSelectWithHaptic);
        scheduleOnRN(
          handleEmitSnap,
          { ...EMPTY_CANVAS_SNAP_GUIDES, isDragging: true },
          false,
        );
      })
      .onUpdate(event => {
        'worklet';
        const w = canvasWSV.value;
        const h = canvasHSV.value;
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
            handleCommitTransform,
            txSV.value,
            tySV.value,
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    const pinch = Gesture.Pinch()
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startScaleSV.value = scaleSV.value;
        scheduleOnRN(handleSelectWithHaptic);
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
            handleCommitTransform,
            txSV.value,
            tySV.value,
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    const rotation = Gesture.Rotation()
      .onStart(() => {
        'worklet';
        activeGestureCountSV.value += 1;
        startRotSV.value = rotSV.value;
        lastSnapRotSV.value = -1;
        scheduleOnRN(handleSelectWithHaptic);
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
            handleCommitTransform,
            txSV.value,
            tySV.value,
            scaleSV.value,
            rotSV.value,
          );
        }
      });

    return Gesture.Simultaneous(pan, pinch, rotation);
  }, [
    activeGestureCountSV,
    canvasHSV,
    canvasWSV,
    handleCommitTransform,
    handleEmitSnap,
    handleSelectWithHaptic,
    lastSnapMaskSV,
    lastSnapRotSV,
    rotSV,
    scaleSV,
    startRotSV,
    startScaleSV,
    startTxSV,
    startTySV,
    txSV,
    tySV,
  ]);

  const style = clip.textStyle;
  if (!style) {
    return null;
  }

  const hasStroke = Boolean(style.strokeColor && (style.strokeWidth ?? 0) > 0);

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        testID={`live-text-overlay-${clip.id}`}
        style={[styles.overlayAnchor, animStyle]}>
        <View
          style={[
            styles.overlayBox,
            isSelected && styles.overlayBoxSelected,
            style.backgroundColor
              ? { backgroundColor: style.backgroundColor }
              : null,
            hasStroke
              ? {
                  borderWidth: style.strokeWidth ?? 1.5,
                  borderColor: style.strokeColor,
                }
              : null,
          ]}>
          <Text
            style={[
              styles.liveText,
              style.isBold ? styles.textBold : styles.textRegular,
              style.isItalic && styles.textItalic,
              hasStroke ? styles.strokeShadow : styles.defaultShadow,
              {
                color: style.color,
                fontSize: style.fontSize,
                fontFamily:
                  style.fontFamily === 'System' ? undefined : style.fontFamily,
                textAlign: style.alignment,
                textShadowColor: style.strokeColor ?? 'rgba(0, 0, 0, 0.7)',
              },
            ]}>
            {style.content}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
});

export const TextLivePreview = React.memo(function TextLivePreviewImpl({
  aspectRatio,
  activeVideoClip,
  visibleTextClips,
  selectedTextClipId,
  playheadMs,
  animationTriggerKey,
  onSelectTextClip,
  onDragSelectedPosition,
  onTransformTextClip,
}: TextLivePreviewProps) {
  const { width, height } = useWindowDimensions();
  const [snapGuides, setSnapGuides] = useState<CanvasSnapGuides>(
    EMPTY_CANVAS_SNAP_GUIDES,
  );
  const maxW = width - spacing.lg * 2;
  const maxH = Math.min(height * 0.34, 270);
  const ratio = getRatioMultiplier(aspectRatio);

  let canvasW = maxW;
  let canvasH = canvasW / ratio;
  if (canvasH > maxH) {
    canvasH = maxH;
    canvasW = canvasH * ratio;
  }

  const roundedW = Math.round(canvasW);
  const roundedH = Math.round(canvasH);

  return (
    <View style={styles.stage} testID="text-live-preview">
      <View style={[styles.canvas, { width: roundedW, height: roundedH }]}>
        {activeVideoClip?.thumbnailUri ? (
          <Image
            source={{ uri: activeVideoClip.thumbnailUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.emptyBg}>
            <AppIcon name="film" size={26} color={colors.accent} />
            <Text style={styles.emptyBgText}>{aspectRatio} Preview</Text>
          </View>
        )}

        {activeVideoClip?.type === 'video' && activeVideoClip.mediaSourceUri ? (
          <NativeVideoSurface
            sourceUri={activeVideoClip.mediaSourceUri}
            paused
            seekPositionMs={Math.max(
              0,
              playheadMs - activeVideoClip.timelineStartMs,
            )}
            volume={0}
            playbackSpeed={activeVideoClip.playbackSpeed}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {visibleTextClips.map(clip => (
          <AnimatedOverlayItem
            key={clip.id}
            clip={clip}
            isSelected={clip.id === selectedTextClipId}
            canvasW={roundedW}
            canvasH={roundedH}
            animationTriggerKey={animationTriggerKey}
            onSelectClip={onSelectTextClip}
            onDragPosition={onDragSelectedPosition}
            onTransformClip={onTransformTextClip}
            onSnapGuidesChange={setSnapGuides}
          />
        ))}

        {snapGuides.isDragging ? (
          <View
            pointerEvents="none"
            style={[
              styles.safeZoneFrame,
              {
                left: Math.round(roundedW * SAFE_ZONE_INSET_RATIO),
                right: Math.round(roundedW * SAFE_ZONE_INSET_RATIO),
                top: Math.round(roundedH * SAFE_ZONE_INSET_RATIO),
                bottom: Math.round(roundedH * SAFE_ZONE_INSET_RATIO),
              },
            ]}
          />
        ) : null}
        {snapGuides.centerX ? (
          <View pointerEvents="none" style={styles.snapGuideVertical} />
        ) : null}
        {snapGuides.centerY ? (
          <View pointerEvents="none" style={styles.snapGuideHorizontal} />
        ) : null}
      </View>

      <Text style={styles.dragHint}>
        Drag, pinch to resize, or rotate (360°) directly on the preview
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xs,
    paddingBottom: 6,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.canvasSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  canvas: {
    backgroundColor: colors.secondaryBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  emptyBg: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyBgText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  overlayAnchor: {
    position: 'absolute',
    maxWidth: '88%',
  },
  overlayBox: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.xs,
  },
  overlayBoxSelected: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.ochre,
  },
  liveText: {
    textShadowOffset: { width: 0, height: 1 },
  },
  textBold: {
    fontWeight: '700',
  },
  textRegular: {
    fontWeight: '400',
  },
  textItalic: {
    fontStyle: 'italic',
  },
  strokeShadow: {
    textShadowRadius: 5,
  },
  defaultShadow: {
    textShadowRadius: 3,
  },
  safeZoneFrame: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(128, 213, 203, 0.55)',
    borderRadius: radii.xs,
  },
  snapGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: colors.ochre,
    opacity: 0.9,
  },
  snapGuideHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: colors.ochre,
    opacity: 0.9,
  },
  dragHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 5,
  },
});
