import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StudioGradient } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import {
  formatDuration,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import {
  matchesTemplateCategory,
  STARTER_CHIP_CATEGORIES,
  TemplateCategory,
  VIDEO_TEMPLATES,
  VideoTemplateItem,
} from '../data/templatesCatalog';

interface HomeTemplatesStripProps {
  onPressSeeAll: () => void;
  onUseTemplate: (template: VideoTemplateItem) => void;
}

const SCRIM_GRADIENT = [
  'rgba(46, 49, 47, 0)',
  'rgba(46, 49, 47, 0.85)',
  'rgba(25, 28, 27, 0.96)',
] as const;

export function HomeTemplatesStrip({
  onPressSeeAll,
  onUseTemplate,
}: HomeTemplatesStripProps) {
  const [selectedChip, setSelectedChip] = useState<TemplateCategory>('All');

  const visibleTemplates = useMemo(
    () =>
      VIDEO_TEMPLATES.filter(item =>
        matchesTemplateCategory(item, selectedChip),
      ).slice(0, 2),
    [selectedChip],
  );

  return (
    <View style={styles.section} testID="home-templates-strip">
      {/* Header: Starter templates + See all */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Starter templates</Text>
        <Pressable
          testID="home-templates-see-all"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => {
            triggerHapticSelection();
            onPressSeeAll();
          }}>
          <Text style={styles.seeAllText}>See all</Text>
        </Pressable>
      </View>

      {/* Interactive Category Filter Chips: All, Reels, Vlog, Film */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chipsRow}>
        {STARTER_CHIP_CATEGORIES.map(category => {
          const isSelected = category === selectedChip;
          return (
            <Pressable
              key={category}
              testID={`starter-chip-${category}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                triggerHapticSelection();
                setSelectedChip(category);
              }}
              style={[styles.chip, isSelected && styles.chipSelected]}>
              <Text
                style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 2-Column Editorial Photo Template Cards */}
      <View style={styles.gridRow}>
        {visibleTemplates.map(item => (
          <Pressable
            key={item.id}
            testID={`home-template-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Use ${item.title} template`}
            onPress={() => {
              triggerHapticImpact();
              onUseTemplate(item);
            }}
            style={({ pressed }) => [
              styles.card,
              pressed && styles.cardPressed,
            ]}>
            <Image
              source={item.coverImage}
              style={styles.coverImage}
              resizeMode="cover"
            />
            <View style={styles.bottomScrim} pointerEvents="none">
              <StudioGradient colors={SCRIM_GRADIENT} direction="vertical" />
            </View>
            <View style={styles.bottomCopy}>
              <Text numberOfLines={1} style={styles.cardTitle}>
                {item.title}
              </Text>
              <Text numberOfLines={1} style={styles.cardMeta}>
                {formatDuration(item.durationMs)} · {item.clipSlots} clips
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: spacing.md,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.subheading,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  seeAllText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.primary,
  },
  chipsScroll: {
    flexGrow: 0,
  },
  chipsRow: {
    gap: 6,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    justifyContent: 'center',
    ...shadows.card,
  },
  chipSelected: {
    backgroundColor: colors.secondaryContainer,
    shadowOpacity: 0,
    elevation: 0,
  },
  chipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextSelected: {
    color: colors.onSecondaryContainer,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    height: 146,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.card,
  },
  cardPressed: {
    opacity: 0.9,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 82,
  },
  bottomCopy: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    gap: 2,
  },
  cardTitle: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#EFF1EE',
  },
  cardMeta: {
    ...typography.mono,
    fontSize: 11,
    color: 'rgba(239, 241, 238, 0.88)',
  },
});
