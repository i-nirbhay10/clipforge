import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';

interface ClipQuickMenuProps {
  clip: TimelineClip | null;
  isTrackLocked: boolean;
  onSplit: () => void;
  onCopy: () => void;
  onDuplicate: () => void;
  onToggleMute: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
  onClose: () => void;
}

interface MenuAction {
  id: string;
  label: string;
  icon: AppIconName;
  danger?: boolean;
  active?: boolean;
  onPress: () => void;
}

/**
 * CapCut / VN-inspired floating contextual quick-action menu displayed when the
 * user long-presses any clip on the multi-track timeline.
 */
export const ClipQuickMenu = React.memo(function ClipQuickMenuImpl({
  clip,
  isTrackLocked,
  onSplit,
  onCopy,
  onDuplicate,
  onToggleMute,
  onToggleLock,
  onDelete,
  onClose,
}: ClipQuickMenuProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (clip) {
      progress.value = 0;
      progress.value = withTiming(1, {
        duration: 170,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [clip, progress]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 6 }],
  }));

  if (!clip) {
    return null;
  }

  const supportsAudio = clip.type === 'video' || clip.type === 'audio';
  const actions: MenuAction[] = [];

  if (supportsAudio) {
    actions.push({
      id: 'split',
      label: 'Split',
      icon: 'scissors',
      onPress: () => {
        triggerHapticImpact();
        onSplit();
        onClose();
      },
    });
  }

  actions.push(
    {
      id: 'copy',
      label: 'Copy',
      icon: 'copy',
      onPress: () => {
        triggerHapticSelection();
        onCopy();
        onClose();
      },
    },
    {
      id: 'duplicate',
      label: 'Clone',
      icon: 'plus',
      onPress: () => {
        triggerHapticSelection();
        onDuplicate();
        onClose();
      },
    },
  );

  if (supportsAudio) {
    actions.push({
      id: 'mute',
      label: clip.isMuted ? 'Unmute' : 'Mute',
      icon: clip.isMuted ? 'volume' : 'volumeMute',
      active: clip.isMuted,
      onPress: () => {
        triggerHapticSelection();
        onToggleMute();
        onClose();
      },
    });
  }

  actions.push(
    {
      id: 'lock',
      label: isTrackLocked ? 'Unlock' : 'Lock',
      icon: isTrackLocked ? 'unlock' : 'lock',
      active: isTrackLocked,
      onPress: () => {
        triggerHapticSelection();
        onToggleLock();
        onClose();
      },
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: 'trash',
      danger: true,
      onPress: () => {
        triggerHapticImpact();
        onDelete();
        onClose();
      },
    },
  );

  return (
    <Animated.View
      testID="clip-quick-menu"
      style={[styles.container, animStyle]}>
      <View style={styles.clipPill}>
        <Text numberOfLines={1} style={styles.clipTitle}>
          {clip.displayName}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actionsRow}>
        {actions.map(item => (
          <Pressable
            key={item.id}
            testID={`clip-quick-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.actionBtn,
              item.active && styles.actionBtnActive,
              item.danger && styles.actionBtnDanger,
              pressed && styles.actionBtnPressed,
            ]}>
            <AppIcon
              name={item.icon}
              size={14}
              color={
                item.danger
                  ? colors.danger
                  : item.active
                    ? colors.ochre
                    : colors.textPrimary
              }
            />
            <Text
              style={[
                styles.actionLabel,
                item.active && styles.actionLabelActive,
                item.danger && styles.actionLabelDanger,
              ]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Pressable
        testID="clip-quick-close"
        accessibilityRole="button"
        accessibilityLabel="Dismiss clip menu"
        hitSlop={6}
        onPress={onClose}
        style={styles.closeBtn}>
        <AppIcon name="close" size={13} color={colors.textSecondary} />
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.compact,
    marginBottom: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    ...shadows.elevated,
  },
  clipPill: {
    maxWidth: 74,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: radii.xs,
    backgroundColor: colors.secondaryContainer,
  },
  clipTitle: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  actionsRow: {
    gap: 4,
    alignItems: 'center',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
  },
  actionBtnActive: {
    backgroundColor: colors.ochreSoft,
  },
  actionBtnDanger: {
    backgroundColor: colors.dangerSoft,
  },
  actionBtnPressed: {
    opacity: 0.72,
  },
  actionLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  actionLabelActive: {
    color: colors.tertiary,
    fontWeight: '700',
  },
  actionLabelDanger: {
    color: colors.danger,
    fontWeight: '700',
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
