import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticSelection, triggerHapticTick } from '../../../utils';

interface TransitionDurationBarProps {
  durationMs: number;
  disabled: boolean;
  applyToAll: boolean;
  cutCount: number;
  onChangeDurationMs: (nextMs: number) => void;
  onChangeDurationEndMs?: (finalMs: number) => void;
  onToggleApplyToAll: () => void;
}

const MIN_MS = 200;
const MAX_MS = 2000;
const THUMB_SIZE = 18;

export const TransitionDurationBar = React.memo(function TransitionDurationBarImpl({
  durationMs,
  disabled,
  applyToAll,
  cutCount,
  onChangeDurationMs,
  onChangeDurationEndMs,
  onToggleApplyToAll,
}: TransitionDurationBarProps) {
  const [trackWidth, setTrackWidth] = useState(200);
  const clampedMs = Math.min(MAX_MS, Math.max(MIN_MS, durationMs));
  const initialRatio = (clampedMs - MIN_MS) / (MAX_MS - MIN_MS);

  const ratioSV = useSharedValue(initialRatio);
  const trackWidthSV = useSharedValue(trackWidth);
  const lastMsSV = useSharedValue(clampedMs);

  useEffect(() => {
    ratioSV.value = initialRatio;
    lastMsSV.value = clampedMs;
  }, [clampedMs, initialRatio, lastMsSV, ratioSV]);

  useEffect(() => {
    trackWidthSV.value = trackWidth;
  }, [trackWidth, trackWidthSV]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 40) {
      setTrackWidth(measured);
    }
  }, []);

  const handleLiveChange = useCallback(
    (nextMs: number) => {
      triggerHapticTick(50);
      onChangeDurationMs(nextMs);
    },
    [onChangeDurationMs],
  );

  const handleCommit = useCallback(
    (finalMs: number) => {
      onChangeDurationMs(finalMs);
      onChangeDurationEndMs?.(finalMs);
    },
    [onChangeDurationEndMs, onChangeDurationMs],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minPointers(1)
        .maxPointers(1)
        .onBegin(event => {
          'worklet';
          const w = Math.max(40, trackWidthSV.value);
          const r = Math.min(1, Math.max(0, event.x / w));
          ratioSV.value = r;
          const nextMs = Math.round((MIN_MS + r * (MAX_MS - MIN_MS)) / 100) * 100;
          lastMsSV.value = nextMs;
          scheduleOnRN(handleLiveChange, nextMs);
        })
        .onUpdate(event => {
          'worklet';
          const w = Math.max(40, trackWidthSV.value);
          const r = Math.min(1, Math.max(0, event.x / w));
          ratioSV.value = r;
          const nextMs = Math.round((MIN_MS + r * (MAX_MS - MIN_MS)) / 100) * 100;
          if (nextMs !== lastMsSV.value) {
            lastMsSV.value = nextMs;
            scheduleOnRN(handleLiveChange, nextMs);
          }
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleCommit, lastMsSV.value);
        }),
    [disabled, handleCommit, handleLiveChange, lastMsSV, ratioSV, trackWidthSV],
  );

  const fillAnimStyle = useAnimatedStyle(() => ({
    width: `${Math.round(ratioSV.value * 100)}%`,
  }));

  const thumbAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: ratioSV.value * Math.max(0, trackWidthSV.value - THUMB_SIZE) },
    ],
  }));

  return (
    <View style={styles.container}>
      <StudioGradient preset="surfaceHeader" direction="vertical" />
      <View style={styles.topRow}>
        <View style={styles.durationTitleGroup}>
          <AppIcon name="clock" size={12} color={colors.accent} />
          <Text style={styles.label}>DURATION</Text>
          <View style={styles.valuePill}>
            <StudioGradient preset="accentSoft" direction="horizontal" />
            <Text testID="transition-duration-value" style={styles.valueText}>
              {(clampedMs / 1000).toFixed(1)}s
            </Text>
          </View>
        </View>

        <Pressable
          testID="apply-all-transitions-toggle"
          accessibilityRole="switch"
          accessibilityState={{ checked: applyToAll }}
          onPress={() => {
            triggerHapticSelection();
            onToggleApplyToAll();
          }}
          style={[
            styles.applyAllPill,
            applyToAll && styles.applyAllPillActive,
          ]}>
          {applyToAll ? (
            <StudioGradient preset="accentSoft" direction="horizontal" />
          ) : null}
          <View
            style={[styles.checkBox, applyToAll && styles.checkBoxActive]}>
            {applyToAll ? (
              <>
                <StudioGradient preset="accent" direction="diagonal" />
                <AppIcon name="check" size={10} color={colors.textOnAccent} />
              </>
            ) : null}
          </View>
          <Text
            style={[
              styles.applyAllText,
              applyToAll && styles.applyAllTextActive,
            ]}>
            Apply to all ({cutCount})
          </Text>
        </Pressable>
      </View>

      <View style={[styles.sliderRow, disabled && styles.disabled]}>
        <Pressable
          testID="transition-duration-decrease"
          accessibilityRole="button"
          accessibilityLabel="Shorter transition"
          disabled={disabled}
          onPress={() => {
            triggerHapticTick(30);
            const nextMs = Math.max(MIN_MS, clampedMs - 100);
            onChangeDurationMs(nextMs);
            onChangeDurationEndMs?.(nextMs);
          }}
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="minus" size={13} color={colors.textPrimary} />
        </Pressable>

        <GestureDetector gesture={panGesture}>
          <View
            testID="transition-duration-slider"
            onLayout={handleLayout}
            style={styles.trackArea}>
            <View style={styles.trackBg}>
              <Animated.View style={[styles.trackFill, fillAnimStyle]}>
                <StudioGradient preset="accent" direction="horizontal" />
              </Animated.View>
            </View>
            <Animated.View
              pointerEvents="none"
              style={[styles.thumb, thumbAnimStyle]}>
              <StudioGradient preset="accent" direction="diagonal" />
            </Animated.View>
          </View>
        </GestureDetector>

        <Pressable
          testID="transition-duration-increase"
          accessibilityRole="button"
          accessibilityLabel="Longer transition"
          disabled={disabled}
          onPress={() => {
            triggerHapticTick(30);
            const nextMs = Math.min(MAX_MS, clampedMs + 100);
            onChangeDurationMs(nextMs);
            onChangeDurationEndMs?.(nextMs);
          }}
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="plus" size={13} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    backgroundColor: colors.secondaryBackground,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  durationTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    ...typography.overline,
    fontSize: 10,
    color: colors.textSecondary,
  },
  valuePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    overflow: 'hidden',
  },
  valueText: {
    ...typography.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.accent,
  },
  applyAllPill: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  applyAllPillActive: {
    borderColor: colors.accentBorder,
  },
  checkBox: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  checkBoxActive: {
    borderColor: 'rgba(255, 196, 77, 0.7)',
  },
  applyAllText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  applyAllTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  disabled: {
    opacity: 0.4,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.78,
  },
  trackArea: {
    flex: 1,
    height: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.elevatedSurface,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.textPrimary,
    overflow: 'hidden',
  },
});
