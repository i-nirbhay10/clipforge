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
import { colors, radii, shadows, typography } from '../theme';
import { triggerHapticSelection, triggerHapticTick } from '../utils';
import { AppIcon, AppIconName } from './icons/AppIcon';

export interface StudioSliderPreset {
  label: string;
  value: number;
  testID?: string;
}

export interface StudioSliderProps {
  label: string;
  icon?: AppIconName;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  hideHeader?: boolean;
  presets?: readonly StudioSliderPreset[];
  formatValue?: (val: number) => string;
  onChange: (nextVal: number) => void;
  testID?: string;
}

const THUMB_SIZE = 18;

function StudioSliderBase({
  label,
  icon,
  value,
  min,
  max,
  step = 0.05,
  disabled = false,
  hideHeader = false,
  presets,
  formatValue,
  onChange,
  testID,
}: StudioSliderProps) {
  const [trackWidth, setTrackWidth] = useState(180);
  const [liveValue, setLiveValue] = useState(value);
  const safeSpan = Math.max(0.0001, max - min);
  const initialRatio = Math.min(1, Math.max(0, (value - min) / safeSpan));

  const ratioSV = useSharedValue(initialRatio);
  const trackWidthSV = useSharedValue(trackWidth);
  const minSV = useSharedValue(min);
  const maxSV = useSharedValue(max);
  const stepSV = useSharedValue(step);
  const lastSnappedSV = useSharedValue(value);

  useEffect(() => {
    setLiveValue(value);
    ratioSV.value = Math.min(1, Math.max(0, (value - min) / safeSpan));
    minSV.value = min;
    maxSV.value = max;
    stepSV.value = step;
    lastSnappedSV.value = value;
  }, [lastSnappedSV, max, maxSV, min, minSV, ratioSV, safeSpan, step, stepSV, value]);

  useEffect(() => {
    trackWidthSV.value = trackWidth;
  }, [trackWidth, trackWidthSV]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 40) {
      setTrackWidth(measured);
    }
  }, []);

  const handleLivePreview = useCallback((nextVal: number) => {
    setLiveValue(nextVal);
    triggerHapticTick(50);
  }, []);

  const handleCommit = useCallback(
    (nextVal: number) => {
      setLiveValue(nextVal);
      onChange(nextVal);
    },
    [onChange],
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
          const ratio = Math.min(1, Math.max(0, event.x / w));
          ratioSV.value = ratio;
          const raw = minSV.value + ratio * (maxSV.value - minSV.value);
          const snapped = Math.round(raw / stepSV.value) * stepSV.value;
          const clamped = Math.min(
            maxSV.value,
            Math.max(minSV.value, Number(snapped.toFixed(3))),
          );
          lastSnappedSV.value = clamped;
          scheduleOnRN(handleLivePreview, clamped);
        })
        .onUpdate(event => {
          'worklet';
          const w = Math.max(40, trackWidthSV.value);
          const ratio = Math.min(1, Math.max(0, event.x / w));
          ratioSV.value = ratio;
          const raw = minSV.value + ratio * (maxSV.value - minSV.value);
          const snapped = Math.round(raw / stepSV.value) * stepSV.value;
          const clamped = Math.min(
            maxSV.value,
            Math.max(minSV.value, Number(snapped.toFixed(3))),
          );
          if (clamped !== lastSnappedSV.value) {
            lastSnappedSV.value = clamped;
            scheduleOnRN(handleLivePreview, clamped);
          }
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleCommit, lastSnappedSV.value);
        }),
    [
      disabled,
      handleCommit,
      handleLivePreview,
      lastSnappedSV,
      maxSV,
      minSV,
      ratioSV,
      stepSV,
      trackWidthSV,
    ],
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(ratioSV.value * 100)}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          ratioSV.value * Math.max(0, trackWidthSV.value - THUMB_SIZE),
      },
    ],
  }));

  const displayText = formatValue ? formatValue(liveValue) : `${liveValue}`;

  return (
    <View
      style={[styles.container, disabled && styles.disabled]}
      testID={testID}>
      {!hideHeader ? (
        <View style={styles.metaRow}>
          <View style={styles.labelGroup}>
            {icon ? (
              <AppIcon name={icon} size={13} color={colors.primary} />
            ) : null}
            <Text style={styles.label}>{label}</Text>
          </View>
          <Text style={styles.valueText}>{displayText}</Text>
        </View>
      ) : null}

      <GestureDetector gesture={panGesture}>
        <View onLayout={handleLayout} style={styles.trackHitArea}>
          <View style={styles.trackBg}>
            <Animated.View style={[styles.trackFill, fillStyle]} />
          </View>
          <Animated.View
            pointerEvents="none"
            style={[styles.thumb, thumbStyle]}
          />
        </View>
      </GestureDetector>

      {presets && presets.length > 0 ? (
        <View style={styles.presetsRow}>
          {presets.map(preset => {
            const active = Math.abs(liveValue - preset.value) < 0.01;
            return (
              <Pressable
                key={preset.label}
                testID={preset.testID}
                disabled={disabled}
                onPress={() => {
                  triggerHapticSelection();
                  setLiveValue(preset.value);
                  onChange(preset.value);
                }}
                style={[
                  styles.presetChip,
                  active && styles.presetChipActive,
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    active && styles.presetTextActive,
                  ]}>
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

export const StudioSlider = React.memo(StudioSliderBase);

const styles = StyleSheet.create({
  container: {
    gap: 2,
  },
  disabled: {
    opacity: 0.42,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  label: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  valueText: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  trackHitArea: {
    height: 26,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.cardBackground,
    borderWidth: 2.5,
    borderColor: colors.primary,
    ...shadows.card,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  presetChip: {
    flex: 1,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: colors.secondaryContainer,
  },
  presetText: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  presetTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
});
