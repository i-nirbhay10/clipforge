import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';

interface DashboardHeaderProps {
  onPressSearch: () => void;
  onPressSettings: () => void;
  hasUnreadNotifications?: boolean;
}

export function DashboardHeader({
  onPressSearch,
  onPressSettings,
}: DashboardHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.brandGroup}>
        <View style={styles.brandMark}>
          <AppIcon name="film" size={19} color={colors.onPrimary} />
        </View>
        <Text style={styles.brandName}>Clipforge</Text>
      </View>

      <View style={styles.actionsGroup}>
        <Pressable
          testID="header-search-button"
          accessibilityRole="button"
          accessibilityLabel="Search projects"
          hitSlop={6}
          onPress={() => {
            triggerHapticSelection();
            onPressSearch();
          }}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.iconButtonPressed,
          ]}>
          <AppIcon name="search" size={18} color={colors.textPrimary} />
        </Pressable>

        <Pressable
          testID="header-notifications-button"
          accessibilityRole="button"
          accessibilityLabel="Cloud storage and settings"
          hitSlop={6}
          onPress={() => {
            triggerHapticSelection();
            onPressSettings();
          }}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.iconButtonPressed,
          ]}>
          <AppIcon name="sliders" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  brandName: {
    ...typography.heading,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.25,
    color: colors.textPrimary,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  iconButtonPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
});
