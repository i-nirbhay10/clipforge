import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { STITCH_IMAGES } from '../../../../assets/stitch';
import { AppIcon, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import { ColorGradingSettings, TimelineClip } from '../../../../types';
import { triggerHapticSelection } from '../../../../utils';
import { panelStyles } from './panelStyles';

interface EffectsFiltersPanelProps {
  mode: 'filters' | 'effects';
  selectedClip: TimelineClip | null;
  onSelectFilter: (presetId: string) => void;
  onSelectEffect: (presetId: string) => void;
  onChangeColorGrading: (patch: Partial<ColorGradingSettings>) => void;
  onOpenFiltersStudio: (mode: 'filters' | 'effects') => void;
}

const CINEMATIC_FILTERS = [
  { id: 'none', label: 'Original', tint: 'rgba(0,0,0,0)', dot: '#CBD5E1' },
  {
    id: 'cinematic_teal',
    label: 'Teal',
    tint: 'rgba(14, 116, 144, 0.34)',
    dot: '#0E7490',
  },
  {
    id: 'vintage_sepia',
    label: 'Warm',
    tint: 'rgba(146, 64, 14, 0.36)',
    dot: '#92400E',
  },
  {
    id: 'film_gold',
    label: 'Gold',
    tint: 'rgba(202, 138, 4, 0.30)',
    dot: '#CA8A04',
  },
  {
    id: 'bw_noir',
    label: 'Noir',
    tint: 'rgba(18, 18, 22, 0.56)',
    dot: '#18181B',
  },
  {
    id: 'nature_golden',
    label: 'Amber',
    tint: 'rgba(217, 119, 6, 0.30)',
    dot: '#D97706',
  },
  {
    id: 'portrait_glow',
    label: 'Rose',
    tint: 'rgba(244, 114, 182, 0.28)',
    dot: '#F472B6',
  },
] as const;

const VISUAL_EFFECTS = [
  { id: 'none', label: 'None', accent: '#94A3B8' },
  { id: 'blur', label: 'Blur', accent: '#6366F1' },
  { id: 'glow', label: 'Glow', accent: '#F59E0B' },
  { id: 'cinematic', label: 'Cinema', accent: '#111827' },
  { id: 'lightLeaks', label: 'Leak', accent: '#FB923C' },
  { id: 'glitch', label: 'Glitch', accent: '#EC4899' },
  { id: 'vhs', label: 'VHS', accent: '#8B5CF6' },
  { id: 'motionBlur', label: 'Motion', accent: '#0EA5E9' },
] as const;

export const EffectsFiltersPanel = React.memo(function EffectsFiltersPanelImpl({
  mode,
  selectedClip,
  onSelectFilter,
  onSelectEffect,
  onChangeColorGrading,
  onOpenFiltersStudio,
}: EffectsFiltersPanelProps) {
  const [showGrading, setShowGrading] = useState(false);
  const activeFilterId =
    selectedClip?.effects
      .find(e => e.type.startsWith('filter:'))
      ?.type.replace('filter:', '') ?? 'none';
  const activeEffectId =
    selectedClip?.effects
      .find(e => e.type.startsWith('effect:'))
      ?.type.replace('effect:', '') ?? 'none';

  const grade: ColorGradingSettings = selectedClip?.colorGrading ?? {
    exposure: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
  };
  const hasClip = Boolean(selectedClip);

  const filterThumbSource = selectedClip?.thumbnailUri
    ? { uri: selectedClip.thumbnailUri }
    : STITCH_IMAGES.clipExtraction;
  const effectThumbSource = selectedClip?.thumbnailUri
    ? { uri: selectedClip.thumbnailUri }
    : STITCH_IMAGES.espressoPreview;

  return (
    <View style={panelStyles.stack}>
      {mode === 'filters' ? (
        <>
          <View style={panelStyles.subTabRow}>
            <Pressable
              testID="color-subtab-presets"
              onPress={() => {
                triggerHapticSelection();
                setShowGrading(false);
              }}
              style={[
                panelStyles.subTabBtn,
                !showGrading && panelStyles.subTabBtnActive,
              ]}>
              <AppIcon
                name="palette"
                size={13}
                color={!showGrading ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  panelStyles.subTabText,
                  !showGrading && panelStyles.subTabTextActive,
                ]}>
                Filters
              </Text>
            </Pressable>
            <Pressable
              testID="color-subtab-grading"
              onPress={() => {
                triggerHapticSelection();
                setShowGrading(true);
              }}
              style={[
                panelStyles.subTabBtn,
                showGrading && panelStyles.subTabBtnActive,
              ]}>
              <AppIcon
                name="sliders"
                size={13}
                color={showGrading ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  panelStyles.subTabText,
                  showGrading && panelStyles.subTabTextActive,
                ]}>
                Adjust
              </Text>
            </Pressable>
          </View>

          {!showGrading ? (
            <View style={panelStyles.sectionGroup}>
              <View style={panelStyles.sectionEyebrowRow}>
                <Text style={panelStyles.sectionEyebrow}>Look Presets</Text>
                <Text style={panelStyles.sectionHint}>Live preview grade</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={panelStyles.horizontalRow}>
              {CINEMATIC_FILTERS.map(item => {
                const active = activeFilterId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    testID={`quick-filter-${item.id}`}
                    disabled={!hasClip}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectFilter(item.id);
                    }}
                    style={[
                      styles.thumbCard,
                      active && styles.thumbCardActive,
                    ]}>
                    <View style={styles.photoBox}>
                      <Image
                        source={filterThumbSource}
                        style={styles.photoImg}
                        resizeMode="cover"
                      />
                      <View
                        style={[
                          styles.photoOverlay,
                          { backgroundColor: item.tint },
                        ]}
                      />
                      <View
                        style={[
                          styles.filterDot,
                          { backgroundColor: item.dot },
                        ]}
                      />
                      {active ? (
                        <View style={panelStyles.thumbCheckBadge}>
                          <AppIcon name="check" size={10} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.presetLabel,
                        active && styles.presetLabelActive,
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            </View>
          ) : (
            <View style={panelStyles.sectionCard}>
              <StudioSlider
                testID="grade-exposure-slider"
                label="Exposure"
                icon="sparkles"
                value={grade.exposure}
                min={-1}
                max={1}
                step={0.05}
                disabled={!hasClip}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={v => onChangeColorGrading({ exposure: v })}
              />
              <StudioSlider
                testID="grade-contrast-slider"
                label="Contrast"
                icon="compare"
                value={grade.contrast}
                min={-1}
                max={1}
                step={0.05}
                disabled={!hasClip}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={v => onChangeColorGrading({ contrast: v })}
              />
              <StudioSlider
                testID="grade-warmth-slider"
                label="Warmth"
                icon="palette"
                value={grade.warmth}
                min={-1}
                max={1}
                step={0.05}
                disabled={!hasClip}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={v => onChangeColorGrading({ warmth: v })}
              />
              <StudioSlider
                testID="grade-saturation-slider"
                label="Saturation"
                icon="wand"
                value={grade.saturation}
                min={-1}
                max={1}
                step={0.05}
                disabled={!hasClip}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={v => onChangeColorGrading({ saturation: v })}
              />
            </View>
          )}
        </>
      ) : (
        <View style={panelStyles.sectionGroup}>
          <View style={panelStyles.sectionEyebrowRow}>
            <Text style={panelStyles.sectionEyebrow}>Overlay Effects</Text>
            <Text style={panelStyles.sectionHint}>Select one active look</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
          {VISUAL_EFFECTS.map(item => {
            const active = activeEffectId === item.id;
            return (
              <Pressable
                key={item.id}
                testID={`quick-effect-${item.id}`}
                disabled={!hasClip}
                onPress={() => {
                  triggerHapticSelection();
                  onSelectEffect(item.id);
                }}
                style={[styles.thumbCard, active && styles.thumbCardActive]}>
                <View style={styles.photoBox}>
                  <Image
                    source={effectThumbSource}
                    blurRadius={item.id === 'blur' ? 5 : 0}
                    style={styles.photoImg}
                    resizeMode="cover"
                  />

                  {/* Distinct graphical visual preview per effect */}
                  {item.id === 'glow' ? <View style={styles.fxGlow} /> : null}
                  {item.id === 'cinematic' ? (
                    <>
                      <View style={styles.fxLetterboxTop} />
                      <View style={styles.fxLetterboxBottom} />
                    </>
                  ) : null}
                  {item.id === 'lightLeaks' ? (
                    <View style={styles.fxLeakOrb} />
                  ) : null}
                  {item.id === 'glitch' ? (
                    <>
                      <View style={styles.fxGlitchCyan} />
                      <View style={styles.fxGlitchMagenta} />
                    </>
                  ) : null}
                  {item.id === 'vhs' ? (
                    <>
                      <View style={styles.fxVhsTint} />
                      <View style={styles.fxVhsLine1} />
                      <View style={styles.fxVhsLine2} />
                    </>
                  ) : null}
                  {item.id === 'motionBlur' ? (
                    <>
                      <View style={styles.fxMotionStreak1} />
                      <View style={styles.fxMotionStreak2} />
                    </>
                  ) : null}
                  {item.id === 'none' ? (
                    <View style={styles.fxNoneScrim}>
                      <AppIcon name="close" size={14} color="#FFFFFF" />
                    </View>
                  ) : null}

                  {active ? (
                    <View style={panelStyles.thumbCheckBadge}>
                      <AppIcon name="check" size={10} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.presetLabel,
                    active && styles.presetLabelActive,
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
      )}

      <Pressable
        testID={`open-studio-${mode}`}
        onPress={() => {
          triggerHapticSelection();
          onOpenFiltersStudio(mode);
        }}
        style={panelStyles.studioLinkBtn}>
        <View style={panelStyles.sectionTitleRow}>
          <AppIcon
            name={mode === 'filters' ? 'compare' : 'sparkles'}
            size={14}
            color={colors.onSecondaryContainer}
          />
          <Text style={panelStyles.studioLinkText}>
            {mode === 'filters'
              ? 'Compare Before / After in Studio'
              : 'Customize Intensity & Apply to All'}
          </Text>
        </View>
        <AppIcon
          name="chevronRight"
          size={15}
          color={colors.onSecondaryContainer}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  thumbCard: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  thumbCardActive: {
    borderColor: colors.ochre,
    backgroundColor: colors.cardBackground,
  },
  photoBox: {
    width: 58,
    height: 52,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: '#191C1B',
  },
  photoImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  photoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  filterDot: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  fxGlow: {
    position: 'absolute',
    top: 6,
    left: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(251, 191, 36, 0.36)',
  },
  fxLetterboxTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 9,
    backgroundColor: '#090B0A',
  },
  fxLetterboxBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 9,
    backgroundColor: '#090B0A',
  },
  fxLeakOrb: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(251, 146, 60, 0.62)',
  },
  fxGlitchCyan: {
    position: 'absolute',
    top: 14,
    left: 0,
    width: 42,
    height: 6,
    backgroundColor: 'rgba(34, 211, 238, 0.65)',
  },
  fxGlitchMagenta: {
    position: 'absolute',
    bottom: 14,
    right: 0,
    width: 44,
    height: 6,
    backgroundColor: 'rgba(236, 72, 153, 0.65)',
  },
  fxVhsTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(124, 58, 237, 0.25)',
  },
  fxVhsLine1: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  fxVhsLine2: {
    position: 'absolute',
    top: 32,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  fxMotionStreak1: {
    position: 'absolute',
    top: 15,
    left: 4,
    width: 46,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(14, 165, 233, 0.65)',
  },
  fxMotionStreak2: {
    position: 'absolute',
    top: 28,
    left: 10,
    width: 40,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  fxNoneScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(17, 20, 19, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabel: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  presetLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
