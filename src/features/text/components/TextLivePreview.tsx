import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon } from '../../../components';
import {
  buildSiblingSnapTargets,
  CanvasSnapGuideOverlay,
  CanvasSnapGuides,
  EMPTY_CANVAS_SNAP_GUIDES,
  InteractiveOverlayNode,
  NativeVideoSurface,
  OverlayTransformPatch,
  SnapObjectTarget,
} from '../../editor';
import { colors, radii, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';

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
    patch: OverlayTransformPatch,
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

interface AnimatedTextNodeProps {
  clip: TimelineClip;
  aspectRatio: AspectRatioPreset;
  isSelected: boolean;
  canvasW: number;
  canvasH: number;
  animationTriggerKey: number;
  siblingTargets: readonly SnapObjectTarget[];
  onSelectClip: (clipId: string) => void;
  onDragPosition: (x: number, y: number) => void;
  onTransformClip?: (clipId: string, patch: OverlayTransformPatch) => void;
  onSnapGuidesChange: (guides: CanvasSnapGuides) => void;
}

const AnimatedTextNode = React.memo(function AnimatedTextNodeImpl({
  clip,
  aspectRatio,
  isSelected,
  canvasW,
  canvasH,
  animationTriggerKey,
  siblingTargets,
  onSelectClip,
  onDragPosition,
  onTransformClip,
  onSnapGuidesChange,
}: AnimatedTextNodeProps) {
  const animOpacity = useSharedValue(1);
  const animScale = useSharedValue(1);
  const animTranslateY = useSharedValue(0);
  const animationId = clip.textStyle?.animation ?? 'none';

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
      { translateY: animTranslateY.value },
      { scale: animScale.value },
    ],
  }));

  const handleCommit = useCallback(
    (clipId: string, patch: OverlayTransformPatch) => {
      if (onTransformClip) {
        onTransformClip(clipId, patch);
      } else if (patch.position) {
        onDragPosition(patch.position.x, patch.position.y);
      }
    },
    [onDragPosition, onTransformClip],
  );

  if (!clip.textStyle) {
    return null;
  }

  return (
    <Animated.View
      testID={`live-text-overlay-${clip.id}`}
      pointerEvents="box-none"
      style={[styles.animLayer, animStyle]}>
      <InteractiveOverlayNode
        overlay={clip}
        aspectRatio={aspectRatio}
        frameW={canvasW}
        frameH={canvasH}
        posX={clip.transform.position.x}
        posY={clip.transform.position.y}
        rotDeg={clip.transform.rotationDeg}
        scale={clip.transform.scale || 1}
        scaleX={clip.transform.scaleX}
        scaleY={clip.transform.scaleY}
        opacity={clip.opacity}
        isSelected={isSelected}
        isFullscreen={false}
        siblingTargets={siblingTargets}
        onSelect={onSelectClip}
        onCommitTransform={handleCommit}
        onSnapGuideChange={onSnapGuidesChange}
      />
    </Animated.View>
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

        {visibleTextClips.map(clip => {
          const siblingTargets = buildSiblingSnapTargets(
            visibleTextClips,
            clip.id,
            roundedW,
            roundedH,
          );
          return (
            <AnimatedTextNode
              key={clip.id}
              clip={clip}
              aspectRatio={aspectRatio}
              isSelected={clip.id === selectedTextClipId}
              canvasW={roundedW}
              canvasH={roundedH}
              animationTriggerKey={animationTriggerKey}
              siblingTargets={siblingTargets}
              onSelectClip={onSelectTextClip}
              onDragPosition={onDragSelectedPosition}
              onTransformClip={onTransformTextClip}
              onSnapGuidesChange={setSnapGuides}
            />
          );
        })}

        <CanvasSnapGuideOverlay
          guides={snapGuides}
          frameW={roundedW}
          frameH={roundedH}
        />
      </View>

      <Text style={styles.dragHint}>
        Drag corners to scale proportionally, edges to resize width/height, or bottom knob to rotate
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
  animLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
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
  dragHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 5,
    textAlign: 'center',
  },
});
