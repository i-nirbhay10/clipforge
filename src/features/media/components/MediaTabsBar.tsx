import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { MediaPickerTab } from '../types';

const TABS: readonly { id: MediaPickerTab; label: string }[] = [
  { id: 'videos', label: 'Videos' },
  { id: 'photos', label: 'Photos' },
  { id: 'albums', label: 'Albums' },
] as const;

interface MediaTabsBarProps {
  activeTab: MediaPickerTab;
  onSelectTab: (tab: MediaPickerTab) => void;
}

export function MediaTabsBar({ activeTab, onSelectTab }: MediaTabsBarProps) {
  return (
    <View style={styles.wrapper} accessibilityRole="tablist">
      {TABS.map(tab => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            testID={`media-tab-${tab.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectTab(tab.id)}
            style={({ pressed }) => [
              styles.tabButton,
              isActive && styles.tabButtonActive,
              pressed && !isActive && styles.tabButtonPressed,
            ]}>
            <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    marginHorizontal: spacing.pageMargin,
    marginTop: 4,
    padding: 4,
    backgroundColor: colors.surfaceContainer,
    borderRadius: radii.md,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.cardBackground,
    ...shadows.card,
  },
  tabButtonPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  tabText: {
    ...typography.bodyMedium,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
