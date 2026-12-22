import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import {
  formatDuration,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import {
  AudioCatalogTrack,
  AudioSortOption,
  MUSIC_CATEGORIES,
  MusicCategory,
} from '../data/audioCatalog';

interface AudioLibraryBrowserProps {
  mode: 'music' | 'sfx';
  searchQuery: string;
  selectedCategory: MusicCategory;
  sortBy: AudioSortOption;
  featuredTracks: readonly AudioCatalogTrack[];
  tracks: readonly AudioCatalogTrack[];
  addedTrackTitles?: ReadonlySet<string>;
  previewTrackId: string | null;
  isPreviewPlaying: boolean;
  onChangeSearch: (value: string) => void;
  onSelectCategory: (category: MusicCategory) => void;
  onCycleSort: () => void;
  onPreviewTrack: (track: AudioCatalogTrack) => void;
  onSelectPortion: (track: AudioCatalogTrack) => void;
  onUseTrack: (track: AudioCatalogTrack) => void;
  onShowLicense: (track: AudioCatalogTrack) => void;
}

const SORT_LABELS: Record<AudioSortOption, string> = {
  popular: 'Popular',
  newest: 'Newest',
  duration: 'Length',
};

export function AudioLibraryBrowser({
  mode,
  searchQuery,
  selectedCategory,
  sortBy,
  featuredTracks,
  tracks,
  addedTrackTitles,
  previewTrackId,
  isPreviewPlaying,
  onChangeSearch,
  onSelectCategory,
  onCycleSort,
  onPreviewTrack,
  onSelectPortion,
  onUseTrack,
  onShowLicense,
}: AudioLibraryBrowserProps) {
  const [spotlightExpanded, setSpotlightExpanded] = useState(true);

  const showSpotlight =
    mode === 'music' &&
    searchQuery.trim().length === 0 &&
    (selectedCategory === 'All' ||
      selectedCategory === 'Trending' ||
      selectedCategory === 'Viral') &&
    featuredTracks.length > 0;

  // Avoid displaying the exact same featured tracks twice back-to-back when the Trending spotlight is expanded
  const featuredIdSet = new Set(featuredTracks.map(item => item.id));
  const listTracks =
    showSpotlight && spotlightExpanded
      ? tracks.filter(item => !featuredIdSet.has(item.id))
      : tracks;

  return (
    <View style={styles.container}>
      {/* Search Music / SFX + Sort Toggle */}
      <View style={styles.searchTopRow}>
        <View style={styles.searchRow}>
          <AppIcon name="search" size={15} color={colors.textSecondary} />
          <TextInput
            testID="audio-search-input"
            value={searchQuery}
            onChangeText={onChangeSearch}
            placeholder={
              mode === 'music'
                ? 'Search trending tracks, artists, mood...'
                : 'Search sound effects...'
            }
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => onChangeSearch('')}>
              <AppIcon name="close" size={14} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="audio-sort-toggle"
          accessibilityRole="button"
          accessibilityLabel={`Sort audio by ${SORT_LABELS[sortBy]}`}
          onPress={() => {
            triggerHapticSelection();
            onCycleSort();
          }}
          style={styles.sortPill}>
          <AppIcon name="sliders" size={12} color={colors.accent} />
          <Text style={styles.sortPillText}>{SORT_LABELS[sortBy]}</Text>
        </Pressable>
      </View>

      {/* Categories: All, Trending, Viral, Recommended, Cinematic, Instrumental, Background, ... */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryRow}>
        {MUSIC_CATEGORIES.map(category => {
          const isSelected = category === selectedCategory;
          return (
            <Pressable
              key={category}
              testID={`audio-category-${category}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                triggerHapticSelection();
                onSelectCategory(category);
              }}
              style={[
                styles.categoryChip,
                isSelected && styles.categoryChipActive,
              ]}>
              {isSelected ? (
                <StudioGradient preset="accentSoft" direction="horizontal" />
              ) : null}
              <Text
                style={[
                  styles.categoryText,
                  isSelected && styles.categoryTextActive,
                ]}>
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Track List with Featured Trending Spotlight Header */}
      <FlashList
        data={listTracks}
        keyExtractor={item => item.id}
        extraData={`${previewTrackId ?? ''}:${isPreviewPlaying}:${addedTrackTitles?.size ?? 0}`}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          showSpotlight ? (
            <View style={styles.spotlightSection} testID="audio-trending-spotlight">
              <Pressable
                testID="audio-spotlight-toggle"
                accessibilityRole="button"
                accessibilityState={{ expanded: spotlightExpanded }}
                onPress={() => {
                  triggerHapticSelection();
                  setSpotlightExpanded(prev => !prev);
                }}
                style={styles.spotlightHeader}>
                <View style={styles.spotlightTitleGroup}>
                  <AppIcon name="sparkles" size={13} color={colors.accent} />
                  <Text style={styles.spotlightTitle}>Trending Now</Text>
                  <View style={styles.freeLicenseNotePill}>
                    <Text style={styles.freeLicenseNoteText}>CC0 Licensed</Text>
                  </View>
                </View>
                <AppIcon
                  name={spotlightExpanded ? 'chevronDown' : 'chevronUp'}
                  size={14}
                  color={colors.textSecondary}
                />
              </Pressable>

              {spotlightExpanded ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.spotlightRow}>
                  {featuredTracks.map(item => {
                    const isThisPlaying =
                      previewTrackId === item.id && isPreviewPlaying;
                    const isAdded = Boolean(addedTrackTitles?.has(item.title));
                    return (
                      <View
                        key={item.id}
                        testID={`trending-card-${item.id}`}
                        style={[
                          styles.trendingCard,
                          isThisPlaying && styles.trendingCardActive,
                        ]}>
                        <StudioGradient
                          colors={item.artworkColors}
                          direction="diagonal"
                        />
                        <View style={styles.trendingScrim} />

                        <View style={styles.trendingTopRow}>
                          <Pressable
                            testID={`audio-license-badge-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`View license for ${item.title}`}
                            hitSlop={4}
                            onPress={() => {
                              triggerHapticSelection();
                              onShowLicense(item);
                            }}
                            style={styles.rankBadge}>
                            <Text style={styles.rankBadgeText}>
                              #{item.trendRank ?? 1} · {item.license.badge}
                            </Text>
                          </Pressable>
                          <Pressable
                            testID={`trending-preview-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Preview ${item.title}`}
                            onPress={() => {
                              triggerHapticImpact();
                              onPreviewTrack(item);
                            }}
                            style={styles.trendingPlayCircle}>
                            <AppIcon
                              name={isThisPlaying ? 'pause' : 'play'}
                              size={12}
                              color="#FFFFFF"
                            />
                          </Pressable>
                        </View>

                        <View style={styles.trendingBottom}>
                          <Text numberOfLines={1} style={styles.trendingTitle}>
                            {item.title}
                          </Text>
                          <Text numberOfLines={1} style={styles.trendingMeta}>
                            {item.artist} · {formatDuration(item.durationMs)}
                          </Text>
                          <View style={styles.trendingActions}>
                            <Pressable
                              testID={`audio-cut-track-${item.id}`}
                              accessibilityRole="button"
                              accessibilityLabel={`Select portion of ${item.title}`}
                              onPress={() => {
                                triggerHapticSelection();
                                onSelectPortion(item);
                              }}
                              style={styles.trendingCutPill}>
                              <AppIcon name="scissors" size={10} color="#FFFFFF" />
                              <Text style={styles.trendingCutText}>Cut</Text>
                            </Pressable>
                            <Pressable
                              testID={`audio-use-track-${item.id}`}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isAdded
                                  ? `Add another copy of ${item.title}`
                                  : `Use ${item.title}`
                              }
                              onPress={() => {
                                triggerHapticImpact();
                                onUseTrack(item);
                              }}
                              style={[
                                styles.trendingUsePill,
                                isAdded && styles.trendingUsePillAdded,
                              ]}>
                              {isAdded ? (
                                <AppIcon
                                  name="check"
                                  size={10}
                                  color={colors.onPrimary}
                                />
                              ) : null}
                              <Text
                                style={[
                                  styles.trendingUseText,
                                  isAdded && styles.trendingUseTextAdded,
                                ]}>
                                {isAdded ? 'Added' : '+ Use'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No matching {mode === 'music' ? 'music tracks' : 'sound effects'}{' '}
              in {selectedCategory}.
            </Text>
          </View>
        }
        ListFooterComponent={
          <View style={styles.licenseFooter}>
            <AppIcon name="check" size={11} color={colors.success} />
            <Text style={styles.licenseFooterText}>
              Royalty-free CC0 studio audio · Safe for personal &amp; commercial
              exports
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isActivePreview = previewTrackId === item.id;
          const isThisPlaying = isActivePreview && isPreviewPlaying;
          const isAdded = Boolean(addedTrackTitles?.has(item.title));

          return (
            <View
              style={[
                styles.trackCard,
                isActivePreview && styles.trackCardActive,
              ]}>
              {/* Gradient Cover Artwork + Live Preview Button */}
              <Pressable
                testID={`audio-preview-track-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={
                  isThisPlaying
                    ? `Pause ${item.title}`
                    : `Preview ${item.title}`
                }
                onPress={() => {
                  triggerHapticImpact();
                  onPreviewTrack(item);
                }}
                style={styles.artCover}>
                <StudioGradient
                  colors={item.artworkColors}
                  direction="diagonal"
                />
                <View style={styles.artOverlay}>
                  <AppIcon
                    name={isThisPlaying ? 'pause' : 'play'}
                    size={15}
                    color="#FFFFFF"
                  />
                </View>
              </Pressable>

              {/* Title, Artist, Popularity & License Pill (tapping body auditions track) */}
              <Pressable
                onPress={() => {
                  triggerHapticSelection();
                  onPreviewTrack(item);
                }}
                style={styles.trackInfo}>
                <View style={styles.titleRow}>
                  <Text numberOfLines={1} style={styles.trackTitle}>
                    {item.title}
                  </Text>
                  {item.trendBadge ? (
                    <View style={styles.trendPill}>
                      <Text style={styles.trendPillText}>
                        {item.trendBadge}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text numberOfLines={1} style={styles.trackMeta}>
                  {item.artist} · {item.usesLabel}
                </Text>

                <View style={styles.subMetaRow}>
                  <Text style={styles.durationText}>
                    {formatDuration(item.durationMs)}
                    {item.bpm ? ` · ${item.bpm} BPM` : ''}
                  </Text>
                  <Pressable
                    testID={`audio-license-badge-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`View license for ${item.title}`}
                    hitSlop={6}
                    onPress={() => {
                      triggerHapticSelection();
                      onShowLicense(item);
                    }}
                    style={styles.ccBadge}>
                    <Text style={styles.ccBadgeText}>{item.license.badge}</Text>
                  </Pressable>
                </View>
              </Pressable>

              {/* Cut Portion + Instant Add Buttons */}
              <View style={styles.actionGroup}>
                <Pressable
                  testID={`audio-cut-track-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Select portion of ${item.title}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectPortion(item);
                  }}
                  style={({ pressed }) => [
                    styles.cutBtn,
                    isActivePreview && styles.cutBtnActive,
                    pressed && styles.btnPressed,
                  ]}>
                  <AppIcon
                    name="scissors"
                    size={13}
                    color={
                      isActivePreview ? colors.accent : colors.textSecondary
                    }
                  />
                </Pressable>

                <Pressable
                  testID={`audio-use-track-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isAdded
                      ? `Add another copy of ${item.title}`
                      : `Use ${item.title}`
                  }
                  onPress={() => {
                    triggerHapticImpact();
                    onUseTrack(item);
                  }}
                  style={({ pressed }) => [
                    styles.useButton,
                    isAdded && styles.useButtonAdded,
                    pressed && styles.btnPressed,
                  ]}>
                  {!isAdded ? (
                    <StudioGradient preset="accent" direction="diagonal" />
                  ) : null}
                  <AppIcon
                    name={isAdded ? 'check' : 'plus'}
                    size={12}
                    color={
                      isAdded
                        ? colors.onSecondaryContainer
                        : colors.textOnAccent
                    }
                  />
                  <Text
                    style={[
                      styles.useButtonText,
                      isAdded && styles.useButtonTextAdded,
                    ]}>
                    {isAdded ? 'Added' : 'Use'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  searchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xs,
  },
  searchRow: {
    flex: 1,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 12.5,
    paddingVertical: 0,
  },
  sortPill: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sortPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  categoryScroll: {
    flexGrow: 0,
    marginBottom: 4,
  },
  categoryRow: {
    gap: 6,
    paddingBottom: 4,
  },
  categoryChip: {
    height: 29,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  categoryChipActive: {
    backgroundColor: 'transparent',
    borderColor: colors.accentBorder,
  },
  categoryText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  categoryTextActive: {
    color: colors.accent,
    fontWeight: '700',
  },
  spotlightSection: {
    marginBottom: 8,
  },
  spotlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  spotlightTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  spotlightTitle: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  freeLicenseNotePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  freeLicenseNoteText: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.success,
  },
  spotlightRow: {
    gap: 8,
    paddingBottom: 2,
  },
  trendingCard: {
    width: 146,
    height: 104,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 9,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  trendingCardActive: {
    borderColor: '#FFFFFF',
    borderWidth: 1.5,
  },
  trendingScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(12, 13, 16, 0.38)',
  },
  trendingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(15, 16, 20, 0.65)',
  },
  rankBadgeText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFC44D',
  },
  trendingPlayCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(15, 16, 20, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendingBottom: {
    gap: 1,
  },
  trendingTitle: {
    ...typography.bodyMedium,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  trendingMeta: {
    ...typography.caption,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  trendingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  trendingCutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(15, 16, 20, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  trendingCutText: {
    ...typography.caption,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  trendingUsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: '#FFFFFF',
  },
  trendingUsePillAdded: {
    backgroundColor: colors.primary,
  },
  trendingUseText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  trendingUseTextAdded: {
    color: colors.onPrimary,
  },
  listContent: {
    paddingTop: 2,
    paddingBottom: spacing.sm,
    gap: 6,
  },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  trackCardActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.elevatedSurface,
  },
  artCover: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  artOverlay: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(12, 13, 16, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackInfo: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trackTitle: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  trendPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  trendPillText: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.accent,
  },
  trackMeta: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationText: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textMuted,
  },
  ccBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
  },
  ccBadgeText: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.success,
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cutBtn: {
    width: 31,
    height: 31,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cutBtnActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  useButton: {
    height: 31,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    overflow: 'hidden',
  },
  useButtonAdded: {
    backgroundColor: colors.secondaryContainer,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  btnPressed: {
    opacity: 0.82,
  },
  useButtonText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  useButtonTextAdded: {
    color: colors.onSecondaryContainer,
  },
  emptyBox: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  licenseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
  },
  licenseFooterText: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
  },
});
