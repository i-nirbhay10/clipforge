import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, AppIconName } from '../../../components';
import {
  radii,
  shadows,
  spacing,
  typography,
  useAppTheme,
} from '../../../theme';
import { triggerHapticSelection } from '../../../utils';

export type DashboardTab = 'home' | 'templates' | 'audio' | 'profile';

interface TabConfig {
  id: DashboardTab;
  label: string;
  icon: AppIconName;
}

const TABS: readonly TabConfig[] = [
  { id: 'home', label: 'Projects', icon: 'folder' },
  { id: 'templates', label: 'Templates', icon: 'template' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'profile', label: 'Profile', icon: 'user' },
] as const;

interface BottomTabBarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
}

export function BottomTabBar({ activeTab, onSelectTab }: BottomTabBarProps) {
  const { colors: themeColors } = useAppTheme();

  return (
    <View
      style={[
        styles.outerFooter,
        { backgroundColor: themeColors.background },
      ]}>
      <View
        style={[
          styles.floatingDock,
          { backgroundColor: themeColors.cardBackground },
        ]}
        accessibilityRole="tablist">
        {TABS.map(tab => {
          const isActive = tab.id === activeTab;
          const tint = isActive
            ? themeColors.onSecondaryContainer
            : themeColors.textSecondary;

          return (
            <Pressable
              key={tab.id}
              testID={`bottom-tab-${tab.id}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                triggerHapticSelection();
                onSelectTab(tab.id);
              }}
              style={({ pressed }) => [
                styles.tabItem,
                isActive && {
                  backgroundColor: themeColors.secondaryContainer,
                },
                pressed && styles.tabPressed,
              ]}>
              <AppIcon name={tab.icon} size={19} color={tint} />
              <Text
                style={[
                  styles.label,
                  { color: tint },
                  isActive && styles.labelActive,
                ]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerFooter: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: 6,
    paddingBottom: 12,
  },
  floatingDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: radii.lg,
    ...shadows.elevated,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 48,
    paddingVertical: 5,
    borderRadius: radii.md,
  },
  tabPressed: {
    opacity: 0.78,
  },
  label: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  labelActive: {
    fontWeight: '700',
  },
});
