import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, AppIconName, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticImpact, triggerHapticSelection } from '../../../utils';

export type AudioSourceMode = 'music' | 'sfx' | 'extract' | 'voiceover';

interface SourceTabSpec {
  id: AudioSourceMode;
  label: string;
  icon: AppIconName;
}

const SOURCE_TABS: readonly SourceTabSpec[] = [
  { id: 'music', label: 'Music', icon: 'audio' },
  { id: 'sfx', label: 'Sound FX', icon: 'sparkles' },
  { id: 'extract', label: 'Extract', icon: 'film' },
  { id: 'voiceover', label: 'Voiceover', icon: 'mic' },
] as const;

interface AudioSourceTabsProps {
  activeMode: AudioSourceMode;
  onSelectMode: (mode: AudioSourceMode) => void;
  onImportLocalAudio: () => void;
}

export function AudioSourceTabs({
  activeMode,
  onSelectMode,
  onImportLocalAudio,
}: AudioSourceTabsProps) {
  return (
    <View style={styles.wrapper}>
      <StudioGradient preset="surfaceHeader" direction="vertical" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        {SOURCE_TABS.map(tab => {
          const isActive = tab.id === activeMode;
          return (
            <Pressable
              key={tab.id}
              testID={`audio-source-${tab.id}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                triggerHapticSelection();
                onSelectMode(tab.id);
              }}
              style={({ pressed }) => [
                styles.pill,
                isActive && styles.pillActive,
                pressed && !isActive && styles.pillPressed,
              ]}>
              {isActive ? (
                <StudioGradient preset="accent" direction="diagonal" />
              ) : null}
              <AppIcon
                name={tab.icon}
                size={15}
                color={isActive ? colors.textOnAccent : colors.textSecondary}
              />
              <Text
                style={[styles.pillText, isActive && styles.pillTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          testID="audio-import-local"
          accessibilityRole="button"
          onPress={() => {
            triggerHapticImpact();
            onImportLocalAudio();
          }}
          style={({ pressed }) => [
            styles.importPill,
            pressed && styles.pillPressed,
          ]}>
          <StudioGradient preset="surfaceTile" direction="vertical" />
          <AppIcon name="folder" size={15} color={colors.accent} />
          <Text style={styles.importText}>Import Local</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    paddingVertical: 7,
    backgroundColor: colors.secondaryBackground,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: spacing.md,
    gap: 7,
  },
  pill: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  pillActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  pillPressed: {
    opacity: 0.78,
  },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  pillTextActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  importPill: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  importText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
