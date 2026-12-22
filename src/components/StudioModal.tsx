import React, { useCallback } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../theme';
import { triggerHapticSelection } from '../utils';
import { AppIcon, AppIconName } from './icons/AppIcon';

export type ModalSizePreset = 'compact' | 'standard' | 'rich';

interface StudioModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: AppIconName;
  onDismiss: () => void;
  children: React.ReactNode;
  size?: ModalSizePreset;
  testID?: string;
  closeButtonTestID?: string;
}

const SIZE_MAX_HEIGHT_RATIO: Record<ModalSizePreset, number> = {
  compact: 0.42,
  standard: 0.52,
  rich: 0.62,
};

/**
 * Clean, transparent-backdrop bottom-placed studio modal built on React Native <Modal>.
 * Anchors cleanly at the bottom with a structured editorial header (title, concise
 * descriptive subtitle, optional status badge, and close button) so the live video
 * preview remains unobstructed above.
 */
function StudioModalBase({
  visible,
  title,
  subtitle,
  badge,
  icon,
  onDismiss,
  children,
  size = 'standard',
  testID,
  closeButtonTestID = 'studio-modal-close',
}: StudioModalProps) {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const handleDismiss = useCallback(() => {
    triggerHapticSelection();
    onDismiss();
  }, [onDismiss]);

  if (!visible) {
    return null;
  }

  const maxDialogHeight = Math.max(
    240,
    Math.min(548, Math.round(screenHeight * SIZE_MAX_HEIGHT_RATIO[size])),
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <Pressable
          testID="studio-modal-backdrop"
          accessibilityRole="button"
          accessibilityLabel={`Close ${title}`}
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
        />

        <View
          testID={testID}
          style={[
            styles.dialog,
            {
              maxHeight: maxDialogHeight,
              paddingBottom: Math.max(spacing.sm, insets.bottom),
            },
          ]}>
          {/* Subtle top editorial dock indicator */}
          <View style={styles.handleRow} pointerEvents="none">
            <View style={styles.handleBar} />
          </View>

          {/* Structured Editorial Header */}
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              {icon ? (
                <View style={styles.titleIconWrap}>
                  <AppIcon
                    name={icon}
                    size={16}
                    color={colors.onSecondaryContainer}
                  />
                </View>
              ) : null}
              <View style={styles.titleTextWrap}>
                <View style={styles.titleLine}>
                  <Text numberOfLines={1} style={styles.title}>
                    {title}
                  </Text>
                  {badge ? (
                    <View style={styles.badgePill}>
                      <Text numberOfLines={1} style={styles.badgeText}>
                        {badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {subtitle ? (
                  <Text numberOfLines={2} style={styles.subtitle}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            </View>

            <Pressable
              testID={closeButtonTestID}
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              hitSlop={8}
              onPress={handleDismiss}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.closeBtnPressed,
              ]}>
              <AppIcon name="close" size={15} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Well-spaced Scrollable Content Area */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export const StudioModal = React.memo(StudioModalBase);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 640,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.cardBackground,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    elevation: 0,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 2,
  },
  handleBar: {
    width: 34,
    height: 3.5,
    borderRadius: radii.pill,
    backgroundColor: colors.outlineVariant,
    opacity: 0.7,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: 6,
    paddingBottom: spacing.compact,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.cardBackground,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    ...typography.subheading,
    fontSize: 15,
    lineHeight: 19,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    flexShrink: 0,
  },
  badgeText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.textSecondary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  closeBtnPressed: {
    opacity: 0.72,
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: spacing.md + 2,
    gap: 12,
  },
});
