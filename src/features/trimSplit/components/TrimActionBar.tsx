import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticImpact } from '../../../utils';

interface TrimActionBarProps {
  canSplit: boolean;
  hasPendingTrim: boolean;
  canDelete: boolean;
  onSplit: () => void;
  onTrim: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function TrimActionBar({
  canSplit,
  hasPendingTrim,
  canDelete,
  onSplit,
  onTrim,
  onDuplicate,
  onDelete,
}: TrimActionBarProps) {
  return (
    <View style={styles.container}>
      <StudioGradient preset="surfaceHeader" direction="vertical" />

      <Pressable
        testID="trim-action-split"
        accessibilityRole="button"
        accessibilityHint="Split the clip at the current playhead frame"
        disabled={!canSplit}
        onPress={() => {
          triggerHapticImpact();
          onSplit();
        }}
        style={({ pressed }) => [
          styles.actionBtn,
          !canSplit && styles.actionDisabled,
          pressed && canSplit && styles.actionPressed,
        ]}>
        <AppIcon
          name="scissors"
          size={18}
          color={canSplit ? colors.textPrimary : colors.textMuted}
        />
        <Text style={[styles.label, !canSplit && styles.labelMuted]}>
          Split
        </Text>
        <Text style={styles.hint}>At needle</Text>
      </Pressable>

      <Pressable
        testID="trim-action-trim"
        accessibilityRole="button"
        accessibilityHint="Apply the selected start and end trim handles"
        onPress={() => {
          triggerHapticImpact();
          onTrim();
        }}
        style={({ pressed }) => [
          styles.actionBtn,
          hasPendingTrim && styles.actionPrimary,
          pressed && styles.actionPressed,
        ]}>
        {hasPendingTrim ? (
          <StudioGradient preset="accent" direction="diagonal" />
        ) : null}
        <AppIcon
          name="check"
          size={18}
          color={hasPendingTrim ? colors.textOnAccent : colors.accent}
        />
        <Text
          style={[styles.label, hasPendingTrim && styles.labelOnAccent]}>
          {hasPendingTrim ? 'Apply Trim' : 'Trim'}
        </Text>
        <Text
          style={[styles.hint, hasPendingTrim && styles.hintOnAccent]}>
          {hasPendingTrim ? 'Save range' : 'Keep clip'}
        </Text>
      </Pressable>

      <Pressable
        testID="trim-action-duplicate"
        accessibilityRole="button"
        accessibilityHint="Insert a copy of this clip right after it"
        onPress={() => {
          triggerHapticImpact();
          onDuplicate();
        }}
        style={({ pressed }) => [
          styles.actionBtn,
          pressed && styles.actionPressed,
        ]}>
        <AppIcon name="copy" size={18} color={colors.textPrimary} />
        <Text style={styles.label}>Duplicate</Text>
        <Text style={styles.hint}>Clone clip</Text>
      </Pressable>

      <Pressable
        testID="trim-action-delete"
        accessibilityRole="button"
        accessibilityHint="Remove this clip from the timeline"
        disabled={!canDelete}
        onPress={() => {
          triggerHapticImpact();
          onDelete();
        }}
        style={({ pressed }) => [
          styles.actionBtn,
          styles.actionDanger,
          !canDelete && styles.actionDisabled,
          pressed && canDelete && styles.actionPressed,
        ]}>
        <StudioGradient preset="danger" direction="diagonal" />
        <AppIcon
          name="trash"
          size={18}
          color={canDelete ? colors.danger : colors.textMuted}
        />
        <Text style={[styles.labelDanger, !canDelete && styles.labelMuted]}>
          Delete
        </Text>
        <Text style={styles.hint}>Remove</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.secondaryBackground,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    gap: 7,
    overflow: 'hidden',
  },
  actionBtn: {
    flex: 1,
    height: 62,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  actionPrimary: {
    backgroundColor: colors.accent,
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  actionDanger: {
    borderColor: colors.dangerBorder,
  },
  actionPressed: {
    opacity: 0.82,
  },
  actionDisabled: {
    opacity: 0.38,
  },
  label: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  labelOnAccent: {
    color: colors.textOnAccent,
  },
  labelDanger: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.error,
  },
  labelMuted: {
    color: colors.textMuted,
  },
  hint: {
    ...typography.caption,
    fontSize: 9,
    color: colors.textMuted,
  },
  hintOnAccent: {
    color: 'rgba(20, 21, 23, 0.75)',
  },
});
