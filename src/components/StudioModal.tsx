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
import { colors, radii, shadows, spacing, typography } from '../theme';
import { triggerHapticSelection } from '../utils';
import { AppIcon, AppIconName } from './icons/AppIcon';

export type ModalSizePreset = 'compact' | 'standard' | 'rich';

interface StudioModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  icon?: AppIconName;
  onDismiss: () => void;
  children: React.ReactNode;
  size?: ModalSizePreset;
  testID?: string;
  closeButtonTestID?: string;
}

const SIZE_MAX_HEIGHT_RATIO: Record<ModalSizePreset, number> = {
  compact: 0.38,
  standard: 0.48,
  rich: 0.58,
};

/**
 * Clean, responsive bottom-placed studio modal built on React Native <Modal>.
 * Anchors at the bottom of the screen so the live video preview stays clearly
 * visible above, adapts flexibly to screen dimensions and safe areas, and
 * dismisses via backdrop tap, close button, or Android hardware back button.
 */
function StudioModalBase({
  visible,
  title,
  subtitle,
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
    220,
    Math.min(520, Math.round(screenHeight * SIZE_MAX_HEIGHT_RATIO[size])),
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
              paddingBottom: Math.max(spacing.xs, insets.bottom),
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              {icon ? (
                <View style={styles.titleIconWrap}>
                  <AppIcon
                    name={icon}
                    size={14}
                    color={colors.onSecondaryContainer}
                  />
                </View>
              ) : null}
              <View style={styles.titleTextWrap}>
                <Text numberOfLines={1} style={styles.title}>
                  {title}
                </Text>
                {subtitle ? (
                  <Text numberOfLines={1} style={styles.subtitle}>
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
    backgroundColor: 'rgba(17, 20, 19, 0.32)',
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
    ...shadows.elevated,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.compact,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.cardBackground,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  titleIconWrap: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.subheading,
    fontSize: 14,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    opacity: 0.72,
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.compact,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
});
