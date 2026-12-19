import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import {
  formatDuration,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import {
  matchesTemplateCategory,
  TEMPLATE_CATEGORIES,
  TemplateCategory,
  VIDEO_TEMPLATES,
  VideoTemplateItem,
} from '../data/templatesCatalog';

interface TemplatesTabViewProps {
  onUseTemplate: (template: VideoTemplateItem) => void;
}

export function TemplatesTabView({ onUseTemplate }: TemplatesTabViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<TemplateCategory>('All');

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VIDEO_TEMPLATES.filter(item => {
      const catMatch = matchesTemplateCategory(item, selectedCategory);
      const queryMatch =
        q.length === 0 ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [searchQuery, selectedCategory]);

  const featured = filteredTemplates[0] ?? null;
  const galleryItems = filteredTemplates.slice(1);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      testID="templates-tab-view">
      {/* Page Title & Beat-Synced Tag (Stitch Templates.html) */}
      <View style={styles.headerRow}>
        <Text style={styles.title}>Templates</Text>
        <Text style={styles.beatTag}>Beat-synced</Text>
      </View>

      {/* Compact Editorial Search Bar */}
      <View style={styles.searchBar}>
        <AppIcon name="search" size={16} color={colors.textMuted} />
        <TextInput
          testID="templates-search-input"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search Reels, Vlog, Travel, Product..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear template search"
            hitSlop={10}
            onPress={() => setSearchQuery('')}>
            <AppIcon name="close" size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Stitch Secondary-Container Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catScroll}
        contentContainerStyle={styles.catRow}>
        {TEMPLATE_CATEGORIES.map(category => {
          const active = category === selectedCategory;
          return (
            <Pressable
              key={category}
              testID={`template-cat-${category}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                triggerHapticSelection();
                setSelectedCategory(category);
              }}
              style={[styles.catChip, active && styles.catChipActive]}>
              <Text style={[styles.catText, active && styles.catTextActive]}>
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {featured ? (
        <>
          {/* Featured Template Spotlight (Stitch Templates.html) */}
          <Pressable
            testID={`template-card-${featured.id}`}
            onPress={() => {
              triggerHapticImpact();
              onUseTemplate(featured);
            }}
            style={({ pressed }) => [
              styles.featuredCard,
              pressed && styles.cardPressed,
            ]}>
            <Image
              source={featured.coverImage}
              style={styles.coverImage}
              resizeMode="cover"
            />
            <View style={styles.featuredScrim}>
              <StudioGradient
                colors={[
                  'rgba(25, 28, 27, 0)',
                  'rgba(25, 28, 27, 0.72)',
                  'rgba(25, 28, 27, 0.94)',
                ]}
                direction="vertical"
              />
            </View>

            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>
                {featured.badge ?? 'Featured'}
              </Text>
            </View>

            <View style={styles.featuredFooter}>
              <View style={styles.featuredMeta}>
                <Text numberOfLines={1} style={styles.featuredTitle}>
                  {featured.title}
                </Text>
                <Text numberOfLines={1} style={styles.featuredSpecs}>
                  {formatDuration(featured.durationMs)} · {featured.clipSlots}{' '}
                  clips · {featured.aspectRatio}
                </Text>
              </View>

              <Pressable
                testID={`use-template-${featured.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Use ${featured.title} template`}
                onPress={() => {
                  triggerHapticImpact();
                  onUseTemplate(featured);
                }}
                style={({ pressed }) => [
                  styles.useBtn,
                  pressed && styles.useBtnPressed,
                ]}>
                <Text style={styles.useBtnText}>Use</Text>
              </Pressable>
            </View>
          </Pressable>

          {/* 2-Column Editorial Template Gallery Grid (Stitch Templates.html) */}
          {galleryItems.length > 0 ? (
            <View style={styles.galleryGrid}>
              {Array.from(
                { length: Math.ceil(galleryItems.length / 2) },
                (_, rowIdx) => {
                  const left = galleryItems[rowIdx * 2];
                  const right = galleryItems[rowIdx * 2 + 1];
                  return (
                    <View key={`tpl-row-${rowIdx}`} style={styles.galleryRow}>
                      {[left, right].map((item, colIdx) =>
                        item ? (
                          <Pressable
                            key={item.id}
                            testID={`use-template-${item.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Use ${item.title} template`}
                            onPress={() => {
                              triggerHapticImpact();
                              onUseTemplate(item);
                            }}
                            style={({ pressed }) => [
                              styles.galleryCard,
                              pressed && styles.cardPressed,
                            ]}>
                            <Image
                              source={item.coverImage}
                              style={styles.coverImage}
                              resizeMode="cover"
                            />
                            <View style={styles.galleryScrim}>
                              <StudioGradient
                                colors={[
                                  'rgba(25, 28, 27, 0)',
                                  'rgba(25, 28, 27, 0.68)',
                                  'rgba(25, 28, 27, 0.94)',
                                ]}
                                direction="vertical"
                              />
                            </View>
                            <View style={styles.galleryOverlay}>
                              <Text
                                numberOfLines={1}
                                style={styles.galleryTitle}>
                                {item.title}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={styles.gallerySpecs}>
                                {formatDuration(item.durationMs)} ·{' '}
                                {item.clipSlots} clips
                              </Text>
                            </View>
                          </Pressable>
                        ) : (
                          <View
                            key={`tpl-spacer-${rowIdx}-${colIdx}`}
                            style={styles.gallerySpacer}
                          />
                        ),
                      )}
                    </View>
                  );
                },
              )}
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.emptyBox}>
          <AppIcon name="template" size={22} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>No templates matched</Text>
          <Text style={styles.emptySub}>
            Try clearing your search or switching category.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.display,
    fontSize: 24,
    lineHeight: 30,
    color: colors.textPrimary,
  },
  beatTag: {
    ...typography.mono,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  searchBar: {
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...shadows.card,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    fontSize: 13.5,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  catScroll: {
    flexGrow: 0,
  },
  catRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    justifyContent: 'center',
    ...shadows.card,
  },
  catChipActive: {
    backgroundColor: colors.secondaryContainer,
    shadowOpacity: 0,
    elevation: 0,
  },
  catText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  catTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  featuredCard: {
    height: 196,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.elevated,
  },
  cardPressed: {
    opacity: 0.92,
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  featuredScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 116,
  },
  featuredBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(25, 28, 27, 0.86)',
  },
  featuredBadgeText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: '#EFF1EE',
  },
  featuredFooter: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  featuredMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  featuredTitle: {
    ...typography.heading,
    fontSize: 18,
    lineHeight: 23,
    color: '#FFFFFF',
  },
  featuredSpecs: {
    ...typography.mono,
    fontSize: 11.5,
    color: '#EFF1EE',
  },
  useBtn: {
    minHeight: 36,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  useBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  useBtnText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  galleryGrid: {
    gap: 10,
  },
  galleryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  galleryCard: {
    flex: 1,
    height: 176,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.card,
  },
  gallerySpacer: {
    flex: 1,
  },
  galleryScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 94,
  },
  galleryOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    gap: 2,
  },
  galleryTitle: {
    ...typography.subheading,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  gallerySpecs: {
    ...typography.mono,
    fontSize: 11,
    color: '#EFF1EE',
  },
  emptyBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
  },
  emptySub: {
    ...typography.body,
    fontSize: 12.5,
    color: colors.textMuted,
  },
});
