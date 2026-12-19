import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEDIA_SORT_OPTIONS, MediaSortOption } from '../types';

interface MediaSearchSortBarProps {
  searchQuery: string;
  onChangeSearch: (value: string) => void;
  sortBy: MediaSortOption;
  onChangeSort: (sort: MediaSortOption) => void;
  onOpenSystemPicker: () => void;
}

export function MediaSearchSortBar({
  searchQuery,
  onChangeSearch,
  sortBy,
  onChangeSort,
  onOpenSystemPicker,
}: MediaSearchSortBarProps) {
  const [isSortModalVisible, setSortModalVisible] = useState(false);

  const activeSortLabel =
    MEDIA_SORT_OPTIONS.find(option => option.id === sortBy)?.label ?? 'Newest';

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <AppIcon name="search" size={16} color={colors.cliporaTextMuted} />
        <TextInput
          testID="media-search-input"
          value={searchQuery}
          onChangeText={onChangeSearch}
          placeholder="Search media..."
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          style={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={10}
            onPress={() => onChangeSearch('')}
            style={styles.clearBtn}>
            <AppIcon name="close" size={14} color={colors.cliporaTextMuted} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        testID="media-sort-button"
        accessibilityRole="button"
        accessibilityLabel={`Sort media: ${activeSortLabel}`}
        onPress={() => setSortModalVisible(true)}
        style={({ pressed }) => [
          styles.actionPill,
          pressed && styles.actionPillPressed,
        ]}>
        <AppIcon name="sort" size={16} color={colors.accent} />
        <Text numberOfLines={1} style={styles.actionPillText}>
          {activeSortLabel.split(' ')[0]}
        </Text>
      </Pressable>

      <Pressable
        testID="media-system-picker-button"
        accessibilityRole="button"
        accessibilityLabel="Open Android System Photo Picker"
        onPress={onOpenSystemPicker}
        style={({ pressed }) => [
          styles.pickerIconBtn,
          pressed && styles.actionPillPressed,
        ]}>
        <AppIcon name="folder" size={17} color={colors.textPrimary} />
      </Pressable>

      <Modal
        visible={isSortModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSortModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSortModalVisible(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Sort Media By</Text>
            {MEDIA_SORT_OPTIONS.map(option => {
              const selected = option.id === sortBy;
              return (
                <Pressable
                  key={option.id}
                  testID={`sort-option-${option.id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    onChangeSort(option.id);
                    setSortModalVisible(false);
                  }}
                  style={({ pressed }) => [
                    styles.sortRow,
                    selected && styles.sortRowSelected,
                    pressed && styles.sortRowPressed,
                  ]}>
                  <Text
                    style={[
                      styles.sortRowText,
                      selected && styles.sortRowTextSelected,
                    ]}>
                    {option.label}
                  </Text>
                  <View
                    style={[
                      styles.radioOuter,
                      selected && styles.radioOuterSelected,
                    ]}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.xs,
  },
  searchBox: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 12,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.elevatedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPill: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pickerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillPressed: {
    backgroundColor: colors.elevatedSurface,
  },
  actionPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayBackdrop,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.cardBackground,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  sortRow: {
    height: 40,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  sortRowSelected: {
    backgroundColor: colors.accentSoft,
  },
  sortRowPressed: {
    backgroundColor: colors.elevatedSurface,
  },
  sortRowText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
  },
  sortRowTextSelected: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
});
