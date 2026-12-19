import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { triggerHapticTick } from '../../../utils';

interface IntensitySliderProps {
  label: string;
  value: number;
  formattedValue?: string;
  accentTone?: 'primary' | 'ochre';
  compact?: boolean;
  hideStepButtons?: boolean;
  disabled?: boolean;
  onChange: (nextValue: number) => void;
  onChangeEnd?: (finalValue: number) => void;
}

const THUMB_SIZE = 18;

export const IntensitySlider = React.memo(function IntensitySliderImpl({
  label,
  value,
  formattedValue,
  accentTone = 'primary',
  compact = false,
  hideStepButtons = false,
  disabled = false,
  onChange,
  onChangeEnd,
}: IntensitySliderProps) {
  const [trackWidth, setTrackWidth] = useState(220);
  const clamped = Math.min(1, Math.max(0, value));
  const percent = Math.round(clamped * 100);
  const toneColor = accentTone === 'ochre' ? colors.ochre : colors.primary;
  const valueTextColor =
    accentTone === 'ochre' ? colors.tertiary : colors.primary;

  const ratioSV = useSharedValue(clamped);
  const trackWidthSV = useSharedValue(trackWidth);
  const lastEmitSV = useSharedValue(clamped);

  useEffect(() => {
    ratioSV.value = clamped;
    lastEmitSV.value = clamped;
  }, [clamped, lastEmitSV, ratioSV]);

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
    (next: number) => {
      triggerHapticTick(50);
      onChange(next);
    },
    [onChange],
  );

  const handleCommit = useCallback(
    (finalValue: number) => {
      onChange(finalValue);
      onChangeEnd?.(finalValue);
    },
    [onChange, onChangeEnd],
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
          const next =
            Math.round(Math.min(1, Math.max(0, event.x / w)) * 100) / 100;
          ratioSV.value = next;
          lastEmitSV.value = next;
          scheduleOnRN(handleLiveChange, next);
        })
        .onUpdate(event => {
          'worklet';
          const w = Math.max(40, trackWidthSV.value);
          const next =
            Math.round(Math.min(1, Math.max(0, event.x / w)) * 100) / 100;
          ratioSV.value = next;
          if (Math.abs(next - lastEmitSV.value) >= 0.02) {
            lastEmitSV.value = next;
            scheduleOnRN(handleLiveChange, next);
          }
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleCommit, lastEmitSV.value);
        }),
    [
      disabled,
      handleCommit,
      handleLiveChange,
      lastEmitSV,
      ratioSV,
      trackWidthSV,
    ],
  );

  const fillAnimStyle = useAnimatedStyle(() => ({
    width: `${Math.round(ratioSV.value * 100)}%`,
  }));

  const thumbAnimStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          ratioSV.value * Math.max(0, trackWidthSV.value - THUMB_SIZE),
      },
    ],
  }));

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
        disabled && styles.disabled,
      ]}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>{label}</Text>
        <Text
          testID={hideStepButtons ? undefined : 'filter-intensity-value'}
          style={[styles.valueText, { color: valueTextColor }]}>
          {formattedValue ?? `${percent}%`}
        </Text>
      </View>

      <View style={styles.sliderRow}>
        {!hideStepButtons ? (
          <Pressable
            testID="intensity-decrease"
            accessibilityRole="button"
            accessibilityLabel="Decrease intensity"
            disabled={disabled}
            onPress={() => {
              triggerHapticTick(30);
              const next = Math.max(0, Number((clamped - 0.1).toFixed(2)));
              onChange(next);
              onChangeEnd?.(next);
            }}
            style={({ pressed }) => [
              styles.stepBtn,
              pressed && styles.btnPressed,
            ]}>
            <AppIcon name="minus" size={13} color={colors.textPrimary} />
          </Pressable>
        ) : null}

        <GestureDetector gesture={panGesture}>
          <View
            testID={hideStepButtons ? undefined : 'filter-intensity-slider'}
            onLayout={handleLayout}
            style={styles.trackTouchArea}>
            <View style={styles.trackBg}>
              <Animated.View
                style={[
                  styles.trackFill,
                  { backgroundColor: toneColor },
                  fillAnimStyle,
                ]}
              />
            </View>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.thumb,
                { borderColor: toneColor },
                thumbAnimStyle,
              ]}
            />
          </View>
        </GestureDetector>

        {!hideStepButtons ? (
          <Pressable
            testID="intensity-increase"
            accessibilityRole="button"
            accessibilityLabel="Increase intensity"
            disabled={disabled}
            onPress={() => {
              triggerHapticTick(30);
              const next = Math.min(1, Number((clamped + 0.1).toFixed(2)));
              onChange(next);
              onChangeEnd?.(next);
            }}
            style={({ pressed }) => [
              styles.stepBtn,
              pressed && styles.btnPressed,
            ]}>
            <AppIcon name="plus" size={13} color={colors.textPrimary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  containerCompact: {
    gap: 2,
  },
  disabled: {
    opacity: 0.42,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  valueText: {
    ...typography.mono,
    fontSize: 12,
    fontWeight: '600',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.78,
  },
  trackTouchArea: {
    flex: 1,
    height: 28,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 4,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.cardBackground,
    borderWidth: 2.5,
    ...shadows.card,
  },
});
