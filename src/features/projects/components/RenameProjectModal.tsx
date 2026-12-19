import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';

interface RenameProjectModalProps {
  visible: boolean;
  initialName: string;
  onClose: () => void;
  onSave: (newName: string) => void;
}

export function RenameProjectModal({
  visible,
  initialName,
  onClose,
  onSave,
}: RenameProjectModalProps) {
  const [value, setValue] = useState(initialName);

  useEffect(() => {
    if (visible) {
      setValue(initialName);
    }
  }, [initialName, visible]);

  const trimmed = value.trim();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Rename Project</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              onPress={onClose}
              style={styles.closeButton}>
              <AppIcon name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <TextInput
            testID="rename-project-input"
            value={value}
            onChangeText={setValue}
            placeholder="Project name"
            placeholderTextColor={colors.textMuted}
            maxLength={60}
            autoFocus
            style={styles.input}
          />

          <View style={styles.actions}>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={onClose}
              style={styles.actionBtn}
            />
            <AppButton
              testID="confirm-rename-project"
              label="Save"
              variant="primary"
              disabled={trimmed.length === 0}
              onPress={() => onSave(trimmed)}
              style={styles.actionBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayBackdrop,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.cliporaSurface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cliporaGlassBorder,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.heading,
    color: colors.textPrimary,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevatedSurface,
  },
  input: {
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    ...typography.body,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionBtn: {
    flex: 1,
  },
});

