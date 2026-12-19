import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { triggerHapticImpact, triggerHapticSelection } from '../../../utils';

interface EditorTopBarProps {
  projectName: string;
  aspectRatio: string;
  frameRate: number;
  canUndo: boolean;
  canRedo: boolean;
  canExport: boolean;
  onPressBack: () => void;
  onPressUndo: () => void;
  onPressRedo: () => void;
  onPressExport: () => void;
}

function EditorTopBarBase({
  projectName,
  aspectRatio,
  frameRate,
  canUndo,
  canRedo,
  canExport,
  onPressBack,
  onPressUndo,
  onPressRedo,
  onPressExport,
}: EditorTopBarProps) {
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 380;

  return (
    <View
      style={[
        styles.container,
        isCompactWidth && styles.containerCompact,
      ]}>
      <View style={styles.leftGroup}>
        <Pressable
          testID="editor-back-button"
          accessibilityRole="button"
          accessibilityLabel="Back to projects"
          hitSlop={8}
          onPress={() => {
            triggerHapticSelection();
            onPressBack();
          }}
          style={({ pressed }) => [
            styles.circleBtn,
            isCompactWidth && styles.circleBtnCompact,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="chevronLeft" size={17} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.projectName}>
            {projectName}
          </Text>
          <View style={styles.metaChip}>
            <Text numberOfLines={1} style={styles.projectMeta}>
              {aspectRatio}·{frameRate}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.rightControls}>
        <Pressable
          testID="editor-undo-button"
          accessibilityRole="button"
          accessibilityLabel="Undo edit"
          hitSlop={7}
          disabled={!canUndo}
          onPress={() => {
            triggerHapticSelection();
            onPressUndo();
          }}
          style={({ pressed }) => [
            styles.circleBtn,
            isCompactWidth && styles.circleBtnCompact,
            !canUndo && styles.disabledBtn,
            pressed && canUndo && styles.btnPressed,
          ]}>
          <AppIcon name="undo" size={14} color={colors.textPrimary} />
        </Pressable>

        <Pressable
          testID="editor-redo-button"
          accessibilityRole="button"
          accessibilityLabel="Redo edit"
          hitSlop={7}
          disabled={!canRedo}
          onPress={() => {
            triggerHapticSelection();
            onPressRedo();
          }}
          style={({ pressed }) => [
            styles.circleBtn,
            isCompactWidth && styles.circleBtnCompact,
            !canRedo && styles.disabledBtn,
            pressed && canRedo && styles.btnPressed,
          ]}>
          <AppIcon name="redo" size={14} color={colors.textPrimary} />
        </Pressable>

        <Pressable
          testID="editor-export-button"
          accessibilityRole="button"
          accessibilityLabel="Export Video"
          hitSlop={6}
          disabled={!canExport}
          onPress={() => {
            triggerHapticImpact();
            onPressExport();
          }}
          style={({ pressed }) => [
            styles.exportBtn,
            isCompactWidth && styles.exportBtnCompact,
            !canExport && styles.disabledBtn,
            pressed && canExport && styles.exportBtnPressed,
          ]}>
          <AppIcon name="export" size={13} color={colors.onPrimary} />
          <Text style={styles.exportText}>Export</Text>
        </Pressable>
      </View>
    </View>
  );
}

export const EditorTopBar = React.memo(EditorTopBarBase);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.compact,
    paddingTop: spacing.xs + 1,
    paddingBottom: spacing.xs,
    backgroundColor: colors.background,
    gap: spacing.xs + 2,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  containerCompact: {
    paddingHorizontal: spacing.sm + 2,
    gap: spacing.xs,
  },
  leftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 3,
    minWidth: 0,
  },
  circleBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...shadows.card,
  },
  circleBtnCompact: {
    width: 30,
    height: 30,
  },
  btnPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  disabledBtn: {
    opacity: 0.38,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  projectName: {
    ...typography.subheading,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  metaChip: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: radii.xs,
    backgroundColor: colors.surfaceContainer,
    flexShrink: 0,
  },
  projectMeta: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  exportBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
    ...shadows.card,
  },
  exportBtnCompact: {
    minHeight: 30,
    paddingHorizontal: 9,
  },
  exportBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  exportText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});
