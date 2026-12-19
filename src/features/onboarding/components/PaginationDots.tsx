import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  SharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, spacing } from '../../../theme';

interface PaginationDotsProps {
  count: number;
  activeIndex: number;
  progress: SharedValue<number>;
  onSelectIndex: (index: number) => void;
}

interface DotItemProps {
  index: number;
  isActive: boolean;
  progress: SharedValue<number>;
  onPress: () => void;
}

function PaginationDot({ index, isActive, progress, onPress }: DotItemProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const distance = Math.min(1, Math.abs(progress.value - index));
    const width = 7 + (1 - distance) * 24;
    const backgroundColor = interpolateColor(
      distance,
      [0, 1],
      [colors.primary, colors.outlineVariant],
    );

    return {
      width: withTiming(width, { duration: 180 }),
      backgroundColor,
    };
  });

  return (
    <Pressable
      testID={`onboarding-dot-${index}`}
      accessibilityRole="tab"
      accessibilityLabel={`Slide ${index + 1}`}
      accessibilityState={{ selected: isActive }}
      hitSlop={10}
      onPress={onPress}
      style={styles.dotTouch}>
      <Animated.View style={[styles.dot, animatedStyle]} />
    </Pressable>
  );
}

export function PaginationDots({
  count,
  activeIndex,
  progress,
  onSelectIndex,
}: PaginationDotsProps) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {Array.from({ length: count }).map((_, index) => (
        <PaginationDot
          key={index}
          index={index}
          isActive={index === activeIndex}
          progress={progress}
          onPress={() => onSelectIndex(index)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dotTouch: {
    paddingVertical: spacing.xxs,
  },
  dot: {
    height: 8,
    borderRadius: radii.pill,
  },
});
