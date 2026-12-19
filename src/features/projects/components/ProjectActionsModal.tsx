import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { Project } from '../../../types';

interface ProjectActionsModalProps {
  project: Project | null;
  onClose: () => void;
  onRename: (project: Project) => void;
  onDuplicate: (project: Project) => void;
  onDelete: (project: Project) => void;
}

interface ActionRowProps {
  icon: AppIconName;
  label: string;
  danger?: boolean;
  onPress: () => void;
}

function ActionRow({ icon, label, danger = false, onPress }: ActionRowProps) {
  const tint = danger ? colors.danger : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.rowPressed,
      ]}>
      <AppIcon name={icon} size={18} color={tint} />
      <Text style={[styles.rowLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function ProjectActionsModal({
  project,
  onClose,
  onRename,
  onDuplicate,
  onDelete,
}: ProjectActionsModalProps) {
  if (!project) {
    return null;
  }

  return (
    <Modal
      visible={Boolean(project)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text numberOfLines={1} style={styles.projectTitle}>
            {project.name}
          </Text>
          <Text style={styles.projectMeta}>
            {project.aspectRatio} · {project.canvasWidth}x{project.canvasHeight}{' '}
            · {project.frameRate} FPS
          </Text>

          <View style={styles.divider} />

          <ActionRow
            icon="edit"
            label="Rename Project"
            onPress={() => onRename(project)}
          />
          <ActionRow
            icon="copy"
            label="Duplicate Project"
            onPress={() => onDuplicate(project)}
          />
          <ActionRow
            icon="trash"
            label="Delete Project"
            danger
            onPress={() => onDelete(project)}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayBackdrop,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.cliporaSurface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.cliporaGlassBorder,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  projectTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
  },
  projectMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
  },
  rowPressed: {
    backgroundColor: colors.elevatedSurface,
  },
  rowLabel: {
    ...typography.bodyMedium,
    fontSize: 15,
  },
});

