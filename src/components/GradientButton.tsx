import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors, radii, spacing, typography } from '../theme';
import { StudioGradient } from './StudioGradient';

interface GradientButtonProps {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  disabled?: boolean;
}

/**
 * Primary Studio Classic CTA button using solid #FF8A00 orange accent
 * with crisp charcoal label contrast and subtle spring feedback.
 */
export function GradientButton({
  label,
  onPress,
  style,
  testID,
  disabled = false,
}: GradientButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) {
            scale.value = withSpring(0.98, { damping: 20, stiffness: 320 });
          }
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 18, stiffness: 280 });
        }}
        style={({ pressed }) => [
          styles.container,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}>
        <StudioGradient preset="accent" direction="diagonal" />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 42,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.42,
  },
  label: {
    ...typography.subheading,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textOnAccent,
    letterSpacing: 0.15,
  },
});
