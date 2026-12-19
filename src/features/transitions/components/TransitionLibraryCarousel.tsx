import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';
import {
  TRANSITION_CATEGORIES,
  TransitionCategory,
  TransitionPresetItem,
} from '../data/transitionsCatalog';

interface TransitionLibraryCarouselProps {
  selectedCategory: TransitionCategory;
  transitions: readonly TransitionPresetItem[];
  selectedTransitionId: string;
  onSelectCategory: (category: TransitionCategory) => void;
  onSelectTransition: (transition: TransitionPresetItem) => void;
}

export function TransitionLibraryCarousel({
  selectedCategory,
  transitions,
  selectedTransitionId,
  onSelectCategory,
  onSelectTransition,
}: TransitionLibraryCarouselProps) {
  return (
    <View style={styles.section} testID="transition-library">
      {/* Categories: Basic, Camera, Blur, Light, Motion, 3D */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}>
        {TRANSITION_CATEGORIES.map(category => {
          const active = category === selectedCategory;
          return (
            <Pressable
              key={category}
              testID={`transition-category-${category}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                triggerHapticSelection();
                onSelectCategory(category);
              }}
              style={[
                styles.categoryChip,
                active && styles.categoryChipActive,
              ]}>
              {active ? (
                <StudioGradient preset="accent" direction="diagonal" />
              ) : null}
              <Text
                style={[
                  styles.categoryText,
                  active && styles.categoryTextActive,
                ]}>
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Interactive Transition Preview Thumbnail Cards */}
      <View style={styles.cardsListWrap}>
        <FlashList
          data={transitions}
          keyExtractor={item => item.id}
          extraData={selectedTransitionId}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardsRow}
          renderItem={({ item }) => {
            const isSelected = item.id === selectedTransitionId;
            return (
              <Pressable
                testID={`transition-card-${item.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  triggerHapticSelection();
                  onSelectTransition(item);
                }}
                style={styles.cardWrap}>
                <View
                  style={[
                    styles.thumbBox,
                    isSelected && styles.thumbBoxSelected,
                  ]}>
                  <StudioGradient colors={item.palette} direction="horizontal" />
                  <View pointerEvents="none" style={styles.centerSeamLine} />

                  <View style={styles.symbolPill}>
                    <Text style={styles.symbolText}>{item.symbol}</Text>
                  </View>

                  {isSelected ? (
                    <View style={styles.checkBadge}>
                      <StudioGradient preset="accent" direction="diagonal" />
                      <AppIcon name="check" size={11} color={colors.textOnAccent} />
                    </View>
                  ) : null}
                </View>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.cardTitle,
                    isSelected && styles.cardTitleSelected,
                  ]}>
                  {item.name}
                </Text>
                <Text style={styles.cardCategory}>{item.category}</Text>
              </Pressable>
            );
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    flex: 1,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  categoryRow: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: 6,
  },
  categoryChip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  categoryChipActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  categoryText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryTextActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  cardsListWrap: {
    height: 112,
  },
  cardsRow: {
    paddingHorizontal: spacing.md,
  },
  cardWrap: {
    width: 88,
    marginRight: spacing.sm,
    alignItems: 'center',
  },
  thumbBox: {
    width: 88,
    height: 66,
    borderRadius: radii.sm,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  thumbBoxSelected: {
    borderColor: colors.ochre,
    borderWidth: 2.5,
  },
  symbolPill: {
    backgroundColor: colors.scrimDark,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderRadius: radii.xs,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  symbolText: {
    ...typography.mono,
    fontSize: 11,
    color: '#FFFFFF',
  },
  checkBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardTitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 5,
    textAlign: 'center',
  },
  cardTitleSelected: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  cardCategory: {
    ...typography.caption,
    fontSize: 9,
    color: colors.textMuted,
  },
  paletteHalfRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '50%',
  },
  centerSeamLine: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    left: '50%',
    width: 1.5,
    marginLeft: -0.75,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
});
