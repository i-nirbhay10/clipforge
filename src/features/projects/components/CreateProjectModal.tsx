import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { AspectRatioPreset } from '../../../types';
import { ASPECT_RATIO_PRESETS } from '../../../utils';

const ASPECT_OPTIONS: AspectRatioPreset[] = ['9:16', '16:9', '1:1', '4:5'];
const FPS_OPTIONS: Array<30 | 60> = [30, 60];

interface CreateProjectModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (params: {
    name: string;
    aspectRatio: AspectRatioPreset;
    frameRate: 30 | 60;
  }) => void;
}

export function CreateProjectModal({
  visible,
  onClose,
  onCreate,
}: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>('9:16');
  const [frameRate, setFrameRate] = useState<30 | 60>(30);

  useEffect(() => {
    if (visible) {
      setName('');
      setAspectRatio('9:16');
      setFrameRate(30);
    }
  }, [visible]);

  const handleSubmit = () => {
    onCreate({
      name: name.trim() || 'Untitled Project',
      aspectRatio,
      frameRate,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'android' ? undefined : 'padding'}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>New Project</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              onPress={onClose}
              style={styles.closeButton}>
              <AppIcon name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Project Name</Text>
          <TextInput
            testID="new-project-name-input"
            value={name}
            onChangeText={setName}
            placeholder="Untitled Project"
            placeholderTextColor={colors.textMuted}
            maxLength={60}
            returnKeyType="done"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Aspect Ratio</Text>
          <View style={styles.optionRow}>
            {ASPECT_OPTIONS.map(preset => {
              const selected = preset === aspectRatio;
              const info = ASPECT_RATIO_PRESETS[preset];
              return (
                <Pressable
                  key={preset}
                  onPress={() => setAspectRatio(preset)}
                  style={[
                    styles.ratioChip,
                    selected && styles.ratioChipSelected,
                  ]}>
                  <Text
                    style={[
                      styles.ratioTitle,
                      selected && styles.ratioTitleSelected,
                    ]}>
                    {preset}
                  </Text>
                  <Text style={styles.ratioSub}>{info.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Target Frame Rate</Text>
          <View style={styles.fpsRow}>
            {FPS_OPTIONS.map(fps => {
              const selected = fps === frameRate;
              return (
                <Pressable
                  key={fps}
                  onPress={() => setFrameRate(fps)}
                  style={[
                    styles.fpsChip,
                    selected && styles.ratioChipSelected,
                  ]}>
                  <Text
                    style={[
                      styles.ratioTitle,
                      selected && styles.ratioTitleSelected,
                    ]}>
                    {fps} FPS
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={onClose}
              style={styles.actionBtn}
            />
            <AppButton
              testID="confirm-create-project"
              label="Create Draft"
              variant="primary"
              onPress={handleSubmit}
              style={styles.actionBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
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
  fieldLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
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
  optionRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  ratioChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  ratioChipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  ratioTitle: {
    ...typography.mono,
    color: colors.textPrimary,
  },
  ratioTitleSelected: {
    color: colors.accent,
  },
  ratioSub: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  fpsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  fpsChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  actionBtn: {
    flex: 1,
  },
});

