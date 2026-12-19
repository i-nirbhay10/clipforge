import React, { useCallback, useEffect, useMemo } from 'react';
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
import { NativeVideoSurface } from '../../editor';
import { colors, radii, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';
import { triggerHapticImpact } from '../../../utils';

interface TextLivePreviewProps {
  aspectRatio: AspectRatioPreset;
  activeVideoClip: TimelineClip | null;
  visibleTextClips: TimelineClip[];
  selectedTextClipId: string | null;
  playheadMs: number;
  animationTriggerKey: number;
  onSelectTextClip: (clipId: string) => void;
  onDragSelectedPosition: (x: number, y: number) => void;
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
  onSelect: () => void;
  onDragPosition: (x: number, y: number) => void;
}

const AnimatedOverlayItem = React.memo(function AnimatedOverlayItemImpl({
  clip,
  isSelected,
  canvasW,
  canvasH,
  animationTriggerKey,
  onSelect,
  onDragPosition,
}: AnimatedOverlayItemProps) {
  const animOpacity = useSharedValue(1);
  const animScale = useSharedValue(1);
  const animTranslateY = useSharedValue(0);
  const dragOffsetX = useSharedValue(0);
  const dragOffsetY = useSharedValue(0);

  const animationId = clip.textStyle?.animation ?? 'none';

  useEffect(() => {
    dragOffsetX.value = 0;
    dragOffsetY.value = 0;
  }, [clip.transform.position.x, clip.transform.position.y, dragOffsetX, dragOffsetY]);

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
      { translateX: dragOffsetX.value },
      { translateY: animTranslateY.value + dragOffsetY.value },
      { scale: animScale.value },
    ],
  }));

  const originXSV = useSharedValue(clip.transform.position.x);
  const originYSV = useSharedValue(clip.transform.position.y);
  const canvasWSV = useSharedValue(Math.max(80, canvasW));
  const canvasHSV = useSharedValue(Math.max(80, canvasH));
  const latestXSV = useSharedValue(clip.transform.position.x);
  const latestYSV = useSharedValue(clip.transform.position.y);
  const movedSV = useSharedValue(false);

  useEffect(() => {
    originXSV.value = clip.transform.position.x;
    originYSV.value = clip.transform.position.y;
    canvasWSV.value = Math.max(80, canvasW);
    canvasHSV.value = Math.max(80, canvasH);
  }, [
    canvasH,
    canvasHSV,
    canvasW,
    canvasWSV,
    clip.transform.position.x,
    clip.transform.position.y,
    originXSV,
    originYSV,
  ]);

  const handleSelectWithHaptic = useCallback(() => {
    triggerHapticImpact();
    onSelect();
  }, [onSelect]);

  const handleCommitPosition = useCallback(
    (x: number, y: number) => {
      onDragPosition(x, y);
    },
    [onDragPosition],
  );

  const dragGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          latestXSV.value = originXSV.value;
          latestYSV.value = originYSV.value;
          movedSV.value = false;
          dragOffsetX.value = 0;
          dragOffsetY.value = 0;
          scheduleOnRN(handleSelectWithHaptic);
        })
        .onUpdate(event => {
          'worklet';
          const safeW = canvasWSV.value;
          const safeH = canvasHSV.value;
          const nextX = Math.max(
            -0.45,
            Math.min(
              0.45,
              Math.round((originXSV.value + event.translationX / safeW) * 100) /
                100,
            ),
          );
          const nextY = Math.max(
            -0.42,
            Math.min(
              0.42,
              Math.round((originYSV.value + event.translationY / safeH) * 100) /
                100,
            ),
          );
          latestXSV.value = nextX;
          latestYSV.value = nextY;
          movedSV.value = true;
          dragOffsetX.value = (nextX - originXSV.value) * safeW;
          dragOffsetY.value = (nextY - originYSV.value) * safeH;
        })
        .onFinalize(() => {
          'worklet';
          dragOffsetX.value = 0;
          dragOffsetY.value = 0;
          if (movedSV.value) {
            scheduleOnRN(handleCommitPosition, latestXSV.value, latestYSV.value);
          }
        }),
    [
      canvasHSV,
      canvasWSV,
      dragOffsetX,
      dragOffsetY,
      handleCommitPosition,
      handleSelectWithHaptic,
      latestXSV,
      latestYSV,
      movedSV,
      originXSV,
      originYSV,
    ],
  );

  const style = clip.textStyle;
  if (!style) {
    return null;
  }

  const offsetX = clip.transform.position.x * canvasW;
  const offsetY = clip.transform.position.y * canvasH;
  const hasStroke = Boolean(style.strokeColor && (style.strokeWidth ?? 0) > 0);

  return (
    <GestureDetector gesture={dragGesture}>
      <View
        testID={`live-text-overlay-${clip.id}`}
        style={[
          styles.overlayAnchor,
          {
            transform: [
              { translateX: offsetX },
              { translateY: offsetY },
              { rotate: `${clip.transform.rotationDeg}deg` },
            ],
          },
        ]}>
        <Animated.View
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
            animStyle,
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
        </Animated.View>
      </View>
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
}: TextLivePreviewProps) {
  const { width, height } = useWindowDimensions();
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
            onSelect={() => onSelectTextClip(clip.id)}
            onDragPosition={onDragSelectedPosition}
          />
        ))}
      </View>

      <Text style={styles.dragHint}>
        Drag text directly on the preview or adjust controls below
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
    borderColor: colors.accent,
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
  dragHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 5,
  },
});
