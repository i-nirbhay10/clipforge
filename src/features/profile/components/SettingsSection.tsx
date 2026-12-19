import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';

interface SettingsSectionProps {
  title: string;
  children: React.ReactNode;
}

export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeading}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

interface SettingsRowProps {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  valueLabel?: string;
  onPress?: () => void;
  toggleValue?: boolean;
  onToggle?: (next: boolean) => void;
  isLast?: boolean;
  testID?: string;
}

export function SettingsRow({
  icon,
  title,
  subtitle,
  valueLabel,
  onPress,
  toggleValue,
  onToggle,
  isLast = false,
  testID,
}: SettingsRowProps) {
  const isSwitchRow = typeof toggleValue === 'boolean' && Boolean(onToggle);

  return (
    <Pressable
      testID={testID}
      accessibilityRole={isSwitchRow ? 'switch' : 'button'}
      disabled={!onPress && !onToggle}
      onPress={
        onPress ?? (isSwitchRow ? () => onToggle?.(!toggleValue) : undefined)
      }
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && !isSwitchRow && styles.rowPressed,
      ]}>
      <View style={styles.iconBadge}>
        <AppIcon name={icon} size={15} color={colors.textSecondary} />
      </View>

      <View style={styles.copyCol}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>

      {isSwitchRow ? (
        <Switch
          value={toggleValue}
          onValueChange={onToggle}
          trackColor={{
            false: colors.border,
            true: colors.accent,
          }}
          thumbColor={colors.textPrimary}
        />
      ) : (
        <View style={styles.rightMeta}>
          {valueLabel ? (
            <Text style={styles.valueLabel}>{valueLabel}</Text>
          ) : null}
          <AppIcon name="chevronRight" size={16} color={colors.textMuted} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: spacing.md,
  },
  sectionHeading: {
    ...typography.overline,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: colors.cliporaTextMuted,
    marginBottom: 5,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 9,
    minHeight: 44,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  rowPressed: {
    backgroundColor: colors.elevatedSurface,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: radii.xs,
    backgroundColor: colors.elevatedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyCol: {
    flex: 1,
  },
  rowTitle: {
    ...typography.bodyMedium,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rowSub: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  rightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  valueLabel: {
    ...typography.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
});
