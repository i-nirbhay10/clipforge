import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';

interface MediaPickerHeaderProps {
  selectedCount: number;
  activeAlbumName: string | null;
  onPressBack: () => void;
  onPressNext: () => void;
}

export function MediaPickerHeader({
  selectedCount,
  activeAlbumName,
  onPressBack,
  onPressNext,
}: MediaPickerHeaderProps) {
  const canProceed = selectedCount > 0;

  return (
    <View style={styles.container}>
      <Pressable
        testID="media-picker-back"
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onPressBack}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.backButtonPressed,
        ]}>
        <AppIcon name="chevronLeft" size={18} color={colors.textPrimary} />
      </Pressable>

      <View style={styles.titleBlock}>
        <Text numberOfLines={1} style={styles.title}>
          Select Media
        </Text>
        {activeAlbumName ? (
          <Text numberOfLines={1} style={styles.subtitle}>
            Album · {activeAlbumName}
          </Text>
        ) : null}
      </View>

      <Pressable
        testID="media-picker-next-top"
        accessibilityRole="button"
        accessibilityLabel="Next"
        disabled={!canProceed}
        onPress={onPressNext}
        style={({ pressed }) => [
          styles.nextButton,
          canProceed ? styles.nextButtonEnabled : styles.nextButtonDisabled,
          pressed && canProceed && styles.nextButtonPressed,
        ]}>
        <Text
          style={[
            styles.nextLabel,
            !canProceed && styles.nextLabelDisabled,
          ]}>
          {canProceed ? `Next (${selectedCount})` : 'Next'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  backButtonPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...typography.subheading,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primary,
    marginTop: 1,
  },
  nextButton: {
    minWidth: 74,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButtonEnabled: {
    backgroundColor: colors.primary,
    ...shadows.card,
  },
  nextButtonPressed: {
    backgroundColor: colors.primaryContainer,
  },
  nextButtonDisabled: {
    backgroundColor: colors.surfaceContainer,
  },
  nextLabel: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  nextLabelDisabled: {
    color: colors.textMuted,
  },
});
