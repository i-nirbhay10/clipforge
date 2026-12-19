import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { triggerHapticImpact, triggerHapticSelection } from '../../../utils';

interface MainActionsHeroProps {
  onPressNewProject: () => void;
  onPressImportVideo: () => void;
  onPressCreateFromPhotos: () => void;
  onPressVoiceover?: () => void;
}

export function MainActionsHero({
  onPressNewProject,
  onPressImportVideo,
  onPressCreateFromPhotos,
  onPressVoiceover,
}: MainActionsHeroProps) {
  const scale = useSharedValue(1);

  const primaryAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.card}>
      {/* Top headline + secondary-container video badge */}
      <View style={styles.topRow}>
        <View style={styles.copyCol}>
          <Text style={styles.headline}>Start a fresh cut</Text>
          <Text style={styles.subheadline}>
            Import clips for a multi-track timeline or auto-assemble a reel.
          </Text>
        </View>
        <View style={styles.videoBadge}>
          <AppIcon name="film" size={20} color={colors.onSecondaryContainer} />
        </View>
      </View>

      {/* Primary CTA + Quick Trim secondary CTA */}
      <View style={styles.actionRow}>
        <Animated.View style={[styles.primaryFlex, primaryAnimatedStyle]}>
          <Pressable
            testID="new-project-cta"
            accessibilityRole="button"
            accessibilityLabel="Create New Project"
            onPress={() => {
              triggerHapticImpact();
              onPressNewProject();
            }}
            onPressIn={() => {
              scale.value = withSpring(0.975, { damping: 20, stiffness: 320 });
            }}
            onPressOut={() => {
              scale.value = withSpring(1, { damping: 18, stiffness: 280 });
            }}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryBtnPressed,
            ]}>
            <AppIcon name="plus" size={18} color={colors.onPrimary} />
            <Text style={styles.primaryBtnText}>New project</Text>
          </Pressable>
        </Animated.View>

        <Pressable
          testID="import-video-button"
          accessibilityRole="button"
          accessibilityLabel="Quick Trim"
          onPress={() => {
            triggerHapticSelection();
            onPressImportVideo();
          }}
          style={({ pressed }) => [
            styles.secondaryBtn,
            pressed && styles.secondaryBtnPressed,
          ]}>
          <AppIcon name="scissors" size={17} color={colors.primary} />
          <Text style={styles.secondaryBtnText}>Quick Trim</Text>
        </Pressable>
      </View>

      {/* Bottom Shortcut Pills: Auto Reel & Voiceover */}
      <View style={styles.pillsRow}>
        <Pressable
          testID="create-from-photos-button"
          accessibilityRole="button"
          onPress={() => {
            triggerHapticSelection();
            onPressCreateFromPhotos();
          }}
          style={({ pressed }) => [
            styles.shortcutPill,
            pressed && styles.shortcutPillPressed,
          ]}>
          <AppIcon name="sparkles" size={15} color={colors.ochre} />
          <Text style={styles.shortcutPillText}>Auto Reel</Text>
        </Pressable>

        <Pressable
          testID="hero-voiceover-button"
          accessibilityRole="button"
          onPress={() => {
            triggerHapticSelection();
            if (onPressVoiceover) {
              onPressVoiceover();
            } else {
              onPressNewProject();
            }
          }}
          style={({ pressed }) => [
            styles.shortcutPill,
            pressed && styles.shortcutPillPressed,
          ]}>
          <AppIcon name="audio" size={15} color={colors.primary} />
          <Text style={styles.shortcutPillText}>Voiceover</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.xl,
    padding: spacing.md,
    gap: spacing.md,
    marginBottom: spacing.lg,
    ...shadows.elevated,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  copyCol: {
    flex: 1,
    gap: 4,
  },
  headline: {
    ...typography.heading,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subheadline: {
    ...typography.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  videoBadge: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryFlex: {
    flex: 1,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shadows.card,
  },
  primaryBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  primaryBtnText: {
    ...typography.bodyMedium,
    fontSize: 14,
    fontWeight: '600',
    color: colors.onPrimary,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  secondaryBtnText: {
    ...typography.bodyMedium,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  shortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryBackground,
  },
  shortcutPillPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  shortcutPillText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
});
