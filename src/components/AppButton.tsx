import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import { AppIcon, AppIconName } from './icons/AppIcon';
import { StudioGradient } from './StudioGradient';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: AppIconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  style,
  testID,
}: AppButtonProps) {
  const textColor =
    variant === 'primary'
      ? colors.textOnAccent
      : variant === 'danger'
        ? colors.error
        : variant === 'ghost'
          ? colors.textSecondary
          : colors.textPrimary;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        pressed && !disabled && pressedStyles[variant],
        disabled && styles.disabled,
        style,
      ]}>
      {variant === 'primary' ? (
        <StudioGradient preset="accent" direction="diagonal" />
      ) : variant === 'danger' ? (
        <StudioGradient preset="danger" direction="horizontal" />
      ) : null}
      {icon ? (
        <View style={styles.iconWrapper}>
          <AppIcon name={icon} size={15} color={textColor} />
        </View>
      ) : null}
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconWrapper: {
    marginRight: spacing.xs,
  },
  label: {
    ...typography.subheading,
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.42,
  },
});

const variantStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
};

const pressedStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: colors.accentPressed,
  },
  secondary: {
    backgroundColor: colors.elevatedSurface,
  },
  outline: {
    backgroundColor: colors.secondaryBackground,
    borderColor: colors.accentBorder,
  },
  ghost: {
    backgroundColor: colors.secondaryBackground,
  },
  danger: {
    opacity: 0.85,
  },
};
