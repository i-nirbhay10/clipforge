import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { STITCH_IMAGES } from '../../../assets/stitch';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, shadows, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';
import {
  FILTER_CATEGORIES,
  FilterCategory,
  FilterPresetItem,
  VISUAL_EFFECT_PRESETS,
  VisualEffectId,
  VisualEffectPresetItem,
} from '../data/filtersCatalog';

interface FilterCarouselProps {
  categories: readonly FilterCategory[];
  selectedCategory: FilterCategory;
  filters: readonly FilterPresetItem[];
  selectedFilterId: string;
  previewThumbUri: string | null;
  intensityPercent?: number;
  onSelectCategory: (category: FilterCategory) => void;
  onSelectFilter: (filter: FilterPresetItem) => void;
}

export const FilterThumbnailCarousel = React.memo(
  function FilterThumbnailCarouselImpl({
    categories = FILTER_CATEGORIES,
    selectedCategory,
    filters,
    selectedFilterId,
    previewThumbUri,
    intensityPercent = 85,
    onSelectCategory,
    onSelectFilter,
  }: FilterCarouselProps) {
    return (
      <View style={styles.section}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionHeading}>Presets</Text>
          <Text style={styles.percentText}>{intensityPercent}%</Text>
        </View>

        {/* Filter Categories */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}>
          {categories.map(category => {
            const isActive = category === selectedCategory;
            return (
              <Pressable
                key={category}
                testID={`filter-category-${category}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  triggerHapticSelection();
                  onSelectCategory(category);
                }}
                style={[
                  styles.categoryChip,
                  isActive && styles.categoryChipActive,
                ]}>
                <Text
                  style={[
                    styles.categoryText,
                    isActive && styles.categoryTextActive,
                  ]}>
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Horizontal Preset Cards (Stitch EffectsColorStudio.html: 64x64 with Warm Ochre ring) */}
        <View style={styles.filterListWrap}>
          <FlashList
            data={filters}
            keyExtractor={item => item.id}
            extraData={selectedFilterId}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbRow}
            renderItem={({ item }) => {
              const isSelected = item.id === selectedFilterId;
              return (
                <Pressable
                  testID={`filter-thumb-${item.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectFilter(item);
                  }}
                  style={styles.thumbCard}>
                  <View
                    style={[
                      styles.thumbBox,
                      isSelected && styles.thumbBoxSelected,
                    ]}>
                    <Image
                      source={
                        previewThumbUri
                          ? { uri: previewThumbUri }
                          : STITCH_IMAGES.clipExtraction
                      }
                      style={styles.coverImage}
                      resizeMode="cover"
                    />

                    {item.id !== 'none' ? (
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          {
                            backgroundColor: item.overlayColor,
                            opacity: item.maxOpacity,
                          },
                        ]}
                      />
                    ) : null}
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[
                      styles.thumbLabel,
                      isSelected && styles.thumbLabelSelected,
                    ]}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    );
  },
);

interface EffectsCarouselProps {
  selectedEffectId: VisualEffectId;
  previewThumbUri: string | null;
  intensityPercent?: number;
  onSelectEffect: (effect: VisualEffectPresetItem) => void;
}

export const EffectsThumbnailCarousel = React.memo(
  function EffectsThumbnailCarouselImpl({
    selectedEffectId,
    previewThumbUri,
    intensityPercent = 80,
    onSelectEffect,
  }: EffectsCarouselProps) {
    return (
      <View style={styles.section}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionHeading}>Visual effects</Text>
          <Text style={styles.percentText}>{intensityPercent}%</Text>
        </View>
        <View style={styles.effectsListWrap}>
          <FlashList
            data={VISUAL_EFFECT_PRESETS}
            keyExtractor={item => item.id}
            extraData={selectedEffectId}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbRow}
            renderItem={({ item }) => {
              const isSelected = item.id === selectedEffectId;
              return (
                <Pressable
                  testID={`effect-thumb-${item.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectEffect(item);
                  }}
                  style={styles.effectCard}>
                  <View
                    style={[
                      styles.effectThumbBox,
                      isSelected && styles.thumbBoxSelected,
                    ]}>
                    <Image
                      source={
                        previewThumbUri
                          ? { uri: previewThumbUri }
                          : STITCH_IMAGES.clipExtraction
                      }
                      style={[styles.coverImage, styles.dimmedThumb]}
                      resizeMode="cover"
                    />
                    <View
                      pointerEvents="none"
                      style={[StyleSheet.absoluteFill, styles.effectTintDimmed]}>
                      <StudioGradient
                        colors={item.accentGradient}
                        direction="diagonal"
                      />
                    </View>

                    <View style={styles.effectTagOverlay}>
                      <AppIcon name="sparkles" size={15} color="#FFFFFF" />
                    </View>
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[
                      styles.thumbLabel,
                      isSelected && styles.thumbLabelSelected,
                    ]}>
                    {item.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.effectSub}>
                    {item.tagline}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    ...typography.subheading,
    fontSize: 15.5,
    color: colors.textPrimary,
  },
  percentText: {
    ...typography.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  categoryRow: {
    gap: 6,
    paddingVertical: 2,
  },
  categoryChip: {
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    justifyContent: 'center',
    ...shadows.card,
  },
  categoryChipActive: {
    backgroundColor: colors.secondaryContainer,
    shadowOpacity: 0,
    elevation: 0,
  },
  categoryText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  filterListWrap: {
    height: 92,
  },
  effectsListWrap: {
    height: 104,
  },
  thumbRow: {
    paddingVertical: 4,
  },
  thumbCard: {
    width: 68,
    marginRight: 10,
    alignItems: 'center',
  },
  thumbBox: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainer,
    position: 'relative',
    ...shadows.card,
  },
  thumbBoxSelected: {
    borderWidth: 2.5,
    borderColor: colors.ochre,
    ...shadows.elevated,
  },
  thumbLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 5,
    textAlign: 'center',
  },
  thumbLabelSelected: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  effectCard: {
    width: 78,
    marginRight: 10,
    alignItems: 'center',
  },
  effectThumbBox: {
    width: 72,
    height: 64,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...shadows.card,
  },
  dimmedThumb: {
    opacity: 0.68,
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  effectTintDimmed: {
    opacity: 0.45,
  },
  effectTagOverlay: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(25, 28, 27, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  effectSub: {
    ...typography.caption,
    fontSize: 9.5,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
