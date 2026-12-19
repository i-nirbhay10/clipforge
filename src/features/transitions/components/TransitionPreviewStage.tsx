import React, { useEffect } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';
import { TransitionPresetItem } from '../data/transitionsCatalog';

interface TransitionPreviewStageProps {
  outgoingClip: TimelineClip;
  incomingClip: TimelineClip;
  aspectRatio: AspectRatioPreset;
  transition: TransitionPresetItem;
  durationMs: number;
  previewKey: number;
  onReplayPreview: () => void;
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

export function TransitionPreviewStage({
  outgoingClip,
  incomingClip,
  aspectRatio,
  transition,
  durationMs,
  previewKey,
  onReplayPreview,
}: TransitionPreviewStageProps) {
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
  const w = Math.round(canvasW);
  const h = Math.round(canvasH);

  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: Math.max(250, durationMs),
      easing: Easing.inOut(Easing.cubic),
    });
  }, [durationMs, previewKey, progress, transition.id]);

  const outgoingStyle = useAnimatedStyle(() => {
    const p = progress.value;
    switch (transition.motion) {
      case 'slideLeft':
        return {
          opacity: 1,
          transform: [{ translateX: -p * w }],
        };
      case 'slideRight':
        return {
          opacity: 1,
          transform: [{ translateX: p * w }],
        };
      case 'zoomIn':
        return {
          opacity: 1 - p,
          transform: [{ scale: 1 + p * 0.35 }],
        };
      case 'zoomOut':
        return {
          opacity: 1 - p,
          transform: [{ scale: 1 - p * 0.25 }],
        };
      case 'spin':
        return {
          opacity: 1 - p,
          transform: [{ rotate: `${p * 90}deg` }, { scale: 1 - p * 0.15 }],
        };
      case 'flip3d':
        return {
          opacity: p < 0.5 ? 1 : 0,
          transform: [{ scaleX: Math.max(0.05, 1 - p * 2) }],
        };
      case 'dipBlack':
      case 'flashWhite':
        return {
          opacity: p < 0.5 ? 1 - p * 2 : 0,
        };
      case 'none':
        return {
          opacity: p < 0.5 ? 1 : 0,
        };
      case 'fade':
      case 'blur':
      case 'light':
      default:
        return {
          opacity: 1 - p,
        };
    }
  });

  const incomingStyle = useAnimatedStyle(() => {
    const p = progress.value;
    switch (transition.motion) {
      case 'slideLeft':
        return {
          opacity: 1,
          transform: [{ translateX: (1 - p) * w }],
        };
      case 'slideRight':
        return {
          opacity: 1,
          transform: [{ translateX: -(1 - p) * w }],
        };
      case 'zoomIn':
        return {
          opacity: p,
          transform: [{ scale: 0.72 + p * 0.28 }],
        };
      case 'zoomOut':
        return {
          opacity: p,
          transform: [{ scale: 1.28 - p * 0.28 }],
        };
      case 'spin':
        return {
          opacity: p,
          transform: [{ rotate: `${(p - 1) * 90}deg` }],
        };
      case 'flip3d':
        return {
          opacity: p >= 0.5 ? 1 : 0,
          transform: [{ scaleX: Math.max(0.05, (p - 0.5) * 2) }],
        };
      case 'dipBlack':
      case 'flashWhite':
        return {
          opacity: p >= 0.5 ? (p - 0.5) * 2 : 0,
        };
      case 'none':
        return {
          opacity: p >= 0.5 ? 1 : 0,
        };
      case 'fade':
      case 'blur':
      case 'light':
      default:
        return {
          opacity: p,
        };
    }
  });

  const flashOverlayStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const peak = 1 - Math.abs(p - 0.5) * 2;
    if (transition.motion === 'flashWhite') {
      return { opacity: peak * 0.85 };
    }
    if (transition.motion === 'light') {
      return { opacity: peak * 0.65 };
    }
    if (transition.motion === 'blur') {
      return { opacity: peak * 0.45 };
    }
    return { opacity: 0 };
  });

  const flashTint =
    transition.motion === 'flashWhite'
      ? '#FFFFFF'
      : transition.motion === 'light'
        ? '#F59E0B'
        : colors.accent;

  return (
    <View style={styles.stage} testID="transition-preview-stage">
      <View style={[styles.canvas, { width: w, height: h }]}>
        {/* Outgoing Clip A */}
        <Animated.View style={[StyleSheet.absoluteFill, outgoingStyle]}>
          {outgoingClip.thumbnailUri ? (
            <Image
              source={{ uri: outgoingClip.thumbnailUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.fallbackA}>
              <Text style={styles.fallbackClipTag}>CLIP A</Text>
              <Text numberOfLines={1} style={styles.fallbackClipName}>
                {outgoingClip.displayName}
              </Text>
            </View>
          )}
        </Animated.View>

        {/* Incoming Clip B */}
        <Animated.View style={[StyleSheet.absoluteFill, incomingStyle]}>
          {incomingClip.thumbnailUri ? (
            <Image
              source={{ uri: incomingClip.thumbnailUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.fallbackB}>
              <Text style={styles.fallbackClipTag}>CLIP B</Text>
              <Text numberOfLines={1} style={styles.fallbackClipName}>
                {incomingClip.displayName}
              </Text>
            </View>
          )}
        </Animated.View>

        {/* Peak light/flash/blur mid-transition overlay */}
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: flashTint },
            flashOverlayStyle,
          ]}
        />

        {/* Cut Pair Indicator Pill */}
        <View style={styles.pairBadge}>
          <Text numberOfLines={1} style={styles.pairBadgeText}>
            {transition.name} · {(durationMs / 1000).toFixed(1)}s
          </Text>
        </View>
      </View>

      {/* Preview Transition Button */}
      <Pressable
        testID="preview-transition-button"
        accessibilityRole="button"
        onPress={onReplayPreview}
        style={({ pressed }) => [
          styles.previewBtn,
          pressed && styles.previewBtnPressed,
        ]}>
        <AppIcon name="play" size={14} color="#FFFFFF" />
        <Text style={styles.previewBtnText}>Preview Transition</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    gap: spacing.xs,
  },
  canvas: {
    backgroundColor: '#191C1B',
    borderRadius: radii.md,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.elevated,
  },
  fallbackA: {
    flex: 1,
    backgroundColor: '#0F4C46',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  fallbackB: {
    flex: 1,
    backgroundColor: '#1F3A36',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  fallbackClipTag: {
    ...typography.overline,
    color: '#A3FAEF',
    marginBottom: 4,
  },
  fallbackClipName: {
    ...typography.caption,
    color: '#FFFFFF',
  },
  pairBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(25, 28, 27, 0.88)',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pairBadgeText: {
    ...typography.mono,
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  previewBtn: {
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...shadows.card,
  },
  previewBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  previewBtnText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
