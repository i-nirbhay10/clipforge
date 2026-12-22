import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  CompareMode,
  EffectsThumbnailCarousel,
  FILTER_CATEGORIES,
  FILTER_PRESETS,
  FilterCategory,
  FilterLivePreview,
  FilterThumbnailCarousel,
  IntensitySlider,
  VisualEffectId,
} from '../features/filters';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  redoTimeline,
  setClipVisualTreatment,
  undoTimeline,
  updateClipColorGrading,
} from '../store/slices/projectsSlice';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { triggerHapticSelection } from '../utils';

type Props = RootStackScreenProps<'FiltersEffects'>;
type StudioMode = 'filters' | 'effects';

export function FiltersEffectsScreen({ navigation, route }: Props) {
  const { projectId, clipId: initialClipId, initialMode } = route.params;
  const dispatch = useAppDispatch();

  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const history = useAppSelector(
    state => state.projects.historyByProjectId[projectId],
  );

  const videoClips = useMemo(
    () =>
      project?.timeline.tracks.find(track => track.type === 'video')?.clips ??
      [],
    [project],
  );

  const targetClip = useMemo(() => {
    if (videoClips.length === 0) {
      return null;
    }
    return (
      videoClips.find(c => c.id === initialClipId) ?? videoClips[0] ?? null
    );
  }, [initialClipId, videoClips]);

  const existingFilter = targetClip?.effects.find(e =>
    e.type.startsWith('filter:'),
  );
  const existingEffect = targetClip?.effects.find(e =>
    e.type.startsWith('effect:'),
  );

  const [studioMode, setStudioMode] = useState<StudioMode>(
    initialMode ?? 'filters',
  );
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('All');
  const [selectedFilterId, setSelectedFilterId] = useState<string>(
    existingFilter?.type.replace('filter:', '') ?? 'none',
  );
  const [filterIntensity, setFilterIntensity] = useState<number>(
    existingFilter?.intensity ?? 0.85,
  );
  const [selectedEffectId, setSelectedEffectId] = useState<VisualEffectId>(
    (existingEffect?.type.replace('effect:', '') as VisualEffectId) ?? 'none',
  );
  const [effectIntensity, setEffectIntensity] = useState<number>(
    existingEffect?.intensity ?? 0.8,
  );
  // Map clip.colorGrading [-1, 1] <-> slider [0, 1] with neutral 0.5 = 0.0
  const [exposure, setExposure] = useState<number>(
    ((targetClip?.colorGrading?.exposure ?? 0) + 1) / 2,
  );
  const [warmth, setWarmth] = useState<number>(
    ((targetClip?.colorGrading?.warmth ?? 0) + 1) / 2,
  );
  const [contrast, setContrast] = useState<number>(
    ((targetClip?.colorGrading?.contrast ?? 0) + 1) / 2,
  );
  const [applyToAllClips, setApplyToAllClips] = useState<boolean>(false);
  const [compareMode, setCompareMode] = useState<CompareMode>('after');

  // Keep local controls synced whenever Undo/Redo updates the underlying clip
  useEffect(() => {
    setSelectedFilterId(existingFilter?.type.replace('filter:', '') ?? 'none');
    setFilterIntensity(existingFilter?.intensity ?? 0.85);
  }, [existingFilter?.intensity, existingFilter?.type]);

  useEffect(() => {
    setSelectedEffectId(
      (existingEffect?.type.replace('effect:', '') as VisualEffectId) ?? 'none',
    );
    setEffectIntensity(existingEffect?.intensity ?? 0.8);
  }, [existingEffect?.intensity, existingEffect?.type]);

  useEffect(() => {
    setExposure(((targetClip?.colorGrading?.exposure ?? 0) + 1) / 2);
    setWarmth(((targetClip?.colorGrading?.warmth ?? 0) + 1) / 2);
    setContrast(((targetClip?.colorGrading?.contrast ?? 0) + 1) / 2);
  }, [
    targetClip?.colorGrading?.contrast,
    targetClip?.colorGrading?.exposure,
    targetClip?.colorGrading?.warmth,
  ]);

  const visibleFilters = useMemo(() => {
    if (selectedCategory === 'All') {
      return FILTER_PRESETS;
    }
    return FILTER_PRESETS.filter(
      item => item.id === 'none' || item.category === selectedCategory,
    );
  }, [selectedCategory]);

  const activeFilterObj = useMemo(
    () =>
      FILTER_PRESETS.find(item => item.id === selectedFilterId) ??
      FILTER_PRESETS[0]!,
    [selectedFilterId],
  );

  if (!project || !targetClip) {
    return (
      <SafeAreaView style={styles.emptyWrap} edges={['top', 'bottom']}>
        <Text style={styles.emptyTitle}>No video clip available</Text>
        <Text style={styles.emptyBody}>
          Import a video or photo onto your timeline before applying filters or
          effects.
        </Text>
        <AppButton label="Back to Editor" onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;

  const commitFilter = (
    nextFilterId: string,
    nextIntensity: number,
    nextApplyAll: boolean = applyToAllClips,
  ) => {
    dispatch(
      setClipVisualTreatment({
        projectId: project.id,
        clipId: targetClip.id,
        category: 'filter',
        presetId: nextFilterId,
        intensity: nextIntensity,
        applyToAllClips: nextApplyAll,
      }),
    );
  };

  const commitEffect = (
    nextEffectId: VisualEffectId,
    nextIntensity: number,
    nextApplyAll: boolean = applyToAllClips,
  ) => {
    dispatch(
      setClipVisualTreatment({
        projectId: project.id,
        clipId: targetClip.id,
        category: 'effect',
        presetId: nextEffectId,
        intensity: nextIntensity,
        applyToAllClips: nextApplyAll,
      }),
    );
  };

  const commitColorGrading = (
    nextPatch: { exposure?: number; warmth?: number; contrast?: number },
    nextApplyAll: boolean = applyToAllClips,
  ) => {
    const targets = nextApplyAll ? videoClips : [targetClip];
    for (const clip of targets) {
      dispatch(
        updateClipColorGrading({
          projectId: project.id,
          clipId: clip.id,
          patch: nextPatch,
        }),
      );
    }
  };

  const handleToggleApplyAll = () => {
    triggerHapticSelection();
    const nextApplyAll = !applyToAllClips;
    setApplyToAllClips(nextApplyAll);
    if (nextApplyAll) {
      commitFilter(selectedFilterId, filterIntensity, true);
      commitEffect(selectedEffectId, effectIntensity, true);
      commitColorGrading(
        {
          exposure: Number(((exposure - 0.5) * 2).toFixed(2)),
          warmth: Number(((warmth - 0.5) * 2).toFixed(2)),
          contrast: Number(((contrast - 0.5) * 2).toFixed(2)),
        },
        true,
      );
    }
  };

  const handleCycleCompare = () => {
    triggerHapticSelection();
    setCompareMode(prev =>
      prev === 'after' ? 'before' : prev === 'before' ? 'split' : 'after',
    );
  };

  const activeIntensity =
    studioMode === 'filters' ? filterIntensity : effectIntensity;
  const isIntensityDisabled =
    studioMode === 'filters'
      ? selectedFilterId === 'none'
      : selectedEffectId === 'none';

  const exposureLabel = `${exposure >= 0.5 ? '+' : ''}${((exposure - 0.5) * 2).toFixed(1)}`;
  const warmthLabel = `${warmth >= 0.5 ? '+' : ''}${Math.round((warmth - 0.5) * 40)}`;
  const contrastLabel = `${contrast >= 0.5 ? '+' : ''}${Math.round((contrast - 0.5) * 40)}`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Stitch Top Studio Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            testID="filters-back-button"
            accessibilityRole="button"
            accessibilityLabel="Discard color changes"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.circleBtn,
              pressed && styles.circleBtnPressed,
            ]}>
            <AppIcon name="close" size={19} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.titleBlock}>
            <Text numberOfLines={1} style={styles.title}>
              Color &amp; filters
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {targetClip.displayName}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="filters-undo-button"
            disabled={!canUndo}
            onPress={() => dispatch(undoTimeline({ projectId: project.id }))}
            style={[styles.smallCircleBtn, !canUndo && styles.disabledBtn]}>
            <AppIcon
              name="undo"
              size={15}
              color={canUndo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="filters-redo-button"
            disabled={!canRedo}
            onPress={() => dispatch(redoTimeline({ projectId: project.id }))}
            style={[styles.smallCircleBtn, !canRedo && styles.disabledBtn]}>
            <AppIcon
              name="redo"
              size={15}
              color={canRedo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="filters-done-button"
            accessibilityRole="button"
            accessibilityLabel="Apply color grade"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.applyBtn,
              pressed && styles.applyBtnPressed,
            ]}>
            <AppIcon name="check" size={16} color={colors.onPrimary} />
            <Text style={styles.applyText}>Apply</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}>
        {/* 1. Centered Live Preview (Stitch EffectsColorStudio.html) */}
        <FilterLivePreview
          clip={targetClip}
          aspectRatio={project.aspectRatio}
          activeFilter={activeFilterObj}
          filterIntensity={filterIntensity}
          activeEffectId={selectedEffectId}
          effectIntensity={effectIntensity}
          exposure={exposure}
          warmth={warmth}
          contrast={contrast}
          compareMode={compareMode}
          onCycleCompareMode={handleCycleCompare}
        />

        {/* 2. Mode Switcher (Filters / Effects) + Apply to All Clips */}
        <View style={styles.modeBar}>
          <View style={styles.modeSegmented}>
            <Pressable
              testID="studio-mode-filters"
              accessibilityRole="tab"
              accessibilityState={{ selected: studioMode === 'filters' }}
              onPress={() => {
                triggerHapticSelection();
                setStudioMode('filters');
              }}
              style={[
                styles.modeTab,
                studioMode === 'filters' && styles.modeTabActive,
              ]}>
              <Text
                style={[
                  styles.modeTabText,
                  studioMode === 'filters' && styles.modeTabTextActive,
                ]}>
                Filters
              </Text>
            </Pressable>
            <Pressable
              testID="studio-mode-effects"
              accessibilityRole="tab"
              accessibilityState={{ selected: studioMode === 'effects' }}
              onPress={() => {
                triggerHapticSelection();
                setStudioMode('effects');
              }}
              style={[
                styles.modeTab,
                studioMode === 'effects' && styles.modeTabActive,
              ]}>
              <Text
                style={[
                  styles.modeTabText,
                  studioMode === 'effects' && styles.modeTabTextActive,
                ]}>
                Effects
              </Text>
            </Pressable>
          </View>

          <Pressable
            testID="apply-to-all-clips-toggle"
            accessibilityRole="switch"
            accessibilityState={{ checked: applyToAllClips }}
            onPress={handleToggleApplyAll}
            style={[
              styles.applyAllPill,
              applyToAllClips && styles.applyAllPillActive,
            ]}>
            <View
              style={[
                styles.applyAllCheck,
                applyToAllClips && styles.applyAllCheckActive,
              ]}>
              {applyToAllClips ? (
                <AppIcon name="check" size={10} color={colors.onPrimary} />
              ) : null}
            </View>
            <Text
              style={[
                styles.applyAllText,
                applyToAllClips && styles.applyAllTextActive,
              ]}>
              Apply to all ({videoClips.length})
            </Text>
          </Pressable>
        </View>

        {/* 3. Presets / Effects Strip (Stitch EffectsColorStudio.html) */}
        {studioMode === 'filters' ? (
          <FilterThumbnailCarousel
            categories={FILTER_CATEGORIES}
            selectedCategory={selectedCategory}
            filters={visibleFilters}
            selectedFilterId={selectedFilterId}
            previewThumbUri={targetClip.thumbnailUri}
            intensityPercent={Math.round(filterIntensity * 100)}
            onSelectCategory={setSelectedCategory}
            onSelectFilter={filter => {
              setSelectedFilterId(filter.id);
              commitFilter(filter.id, filterIntensity);
            }}
          />
        ) : (
          <EffectsThumbnailCarousel
            selectedEffectId={selectedEffectId}
            previewThumbUri={targetClip.thumbnailUri}
            intensityPercent={Math.round(effectIntensity * 100)}
            onSelectEffect={effect => {
              setSelectedEffectId(effect.id);
              commitEffect(effect.id, effectIntensity);
            }}
          />
        )}

        {/* 4. Fine-Tune Adjustment Sliders Card (Stitch EffectsColorStudio.html) */}
        <View style={styles.adjustmentsCard}>
          <IntensitySlider
            label={
              studioMode === 'filters' ? 'Filter intensity' : 'Effect intensity'
            }
            value={activeIntensity}
            disabled={isIntensityDisabled}
            accentTone="primary"
            onChange={nextVal => {
              if (studioMode === 'filters') {
                setFilterIntensity(nextVal);
              } else {
                setEffectIntensity(nextVal);
              }
            }}
            onChangeEnd={finalVal => {
              if (studioMode === 'filters') {
                setFilterIntensity(finalVal);
                commitFilter(selectedFilterId, finalVal);
              } else {
                setEffectIntensity(finalVal);
                commitEffect(selectedEffectId, finalVal);
              }
            }}
          />

          <View style={styles.sliderDivider} />

          <IntensitySlider
            label="Exposure"
            value={exposure}
            formattedValue={exposureLabel}
            accentTone="primary"
            compact
            hideStepButtons
            onChange={setExposure}
            onChangeEnd={finalVal => {
              setExposure(finalVal);
              commitColorGrading({
                exposure: Number(((finalVal - 0.5) * 2).toFixed(2)),
              });
            }}
          />

          <IntensitySlider
            label="Warmth"
            value={warmth}
            formattedValue={warmthLabel}
            accentTone="ochre"
            compact
            hideStepButtons
            onChange={setWarmth}
            onChangeEnd={finalVal => {
              setWarmth(finalVal);
              commitColorGrading({
                warmth: Number(((finalVal - 0.5) * 2).toFixed(2)),
              });
            }}
          />

          <IntensitySlider
            label="Contrast"
            value={contrast}
            formattedValue={contrastLabel}
            accentTone="primary"
            compact
            hideStepButtons
            onChange={setContrast}
            onChangeEnd={finalVal => {
              setContrast(finalVal);
              commitColorGrading({
                contrast: Number(((finalVal - 0.5) * 2).toFixed(2)),
              });
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: spacing.sm,
    gap: 8,
    backgroundColor: colors.background,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  circleBtnPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  smallCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  disabledBtn: {
    opacity: 0.38,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.subheading,
    fontSize: 16,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.mono,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  applyBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    ...shadows.card,
  },
  applyBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  applyText: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  scrollBody: {
    paddingHorizontal: spacing.pageMargin,
    paddingBottom: spacing.xl,
    gap: 14,
  },
  modeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeSegmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainer,
    borderRadius: radii.md,
    padding: 3,
    gap: 3,
  },
  modeTab: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: colors.cardBackground,
    ...shadows.card,
  },
  modeTabText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeTabTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  applyAllPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...shadows.card,
  },
  applyAllPillActive: {
    backgroundColor: colors.secondaryContainer,
    shadowOpacity: 0,
    elevation: 0,
  },
  applyAllCheck: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyAllCheckActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  applyAllText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  applyAllTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  adjustmentsCard: {
    padding: 16,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    gap: 12,
    ...shadows.card,
  },
  sliderDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.heading,
    color: colors.textPrimary,
  },
  emptyBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});
