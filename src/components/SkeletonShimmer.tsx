import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii } from '../theme';

interface SkeletonShimmerProps {
  style?: StyleProp<ViewStyle>;
}

/**
 * Lightweight Reanimated pulse skeleton used while filmstrips, waveforms,
 * or media previews decode asynchronously on Android.
 */
export const SkeletonShimmer = React.memo(function SkeletonShimmerImpl({
  style,
}: SkeletonShimmerProps) {
  const pulse = useSharedValue(0.42);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.88, { duration: 750, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.42, { duration: 750, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return <Animated.View style={[styles.base, style, animStyle]} />;
});

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: radii.sm,
  },
});
