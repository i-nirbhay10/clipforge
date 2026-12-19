import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { STITCH_IMAGES } from '../../../assets/stitch';
import { AppIcon } from '../../../components';
import { NativeVideoSurface } from '../../editor';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';
import { FilterPresetItem, VisualEffectId } from '../data/filtersCatalog';

export type CompareMode = 'after' | 'before' | 'split';

interface FilterLivePreviewProps {
  clip: TimelineClip | null;
  aspectRatio: AspectRatioPreset;
  activeFilter: FilterPresetItem;
  filterIntensity: number;
  activeEffectId: VisualEffectId;
  effectIntensity: number;
  exposure?: number;
  warmth?: number;
  contrast?: number;
  compareMode: CompareMode;
  onCycleCompareMode: () => void;
}

function getRatioValue(preset: AspectRatioPreset): number {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '9:16':
    default:
      return 9 / 16;
  }
}

export const FilterLivePreview = React.memo(function FilterLivePreviewImpl({
  clip,
  aspectRatio,
  activeFilter,
  filterIntensity,
  activeEffectId,
  effectIntensity,
  exposure = 0.5,
  warmth = 0.5,
  contrast = 0.5,
  compareMode,
  onCycleCompareMode,
}: FilterLivePreviewProps) {
  const { width, height } = useWindowDimensions();
  const maxW = Math.min(width - spacing.pageMargin * 2, 260);
  const maxH = Math.min(height * 0.34, 290);
  const ratio = getRatioValue(aspectRatio);

  let canvasW = maxW;
  let canvasH = canvasW / ratio;
  if (canvasH > maxH) {
    canvasH = maxH;
    canvasW = canvasH * ratio;
  }

  const w = Math.round(canvasW);
  const h = Math.round(canvasH);

  const showGraded = compareMode !== 'before';
  const gradeOpacity =
    activeFilter.id === 'none'
      ? 0
      : Math.min(0.75, activeFilter.maxOpacity * filterIntensity);

  const exposureDelta = (exposure - 0.5) * 0.32;
  const warmthDelta = (warmth - 0.5) * 0.28;
  const contrastDelta = (contrast - 0.5) * 0.18;

  const renderGradeLayers = (layerW: number, layerH: number) => (
    <>
      {gradeOpacity > 0 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: activeFilter.overlayColor,
              opacity: gradeOpacity,
            },
          ]}
        />
      ) : null}

      {Math.abs(exposureDelta) > 0.01 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            exposureDelta > 0 ? styles.gradeExposeLight : styles.gradeExposeDark,
            { opacity: Math.abs(exposureDelta) },
          ]}
        />
      ) : null}

      {Math.abs(warmthDelta) > 0.01 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            warmthDelta > 0 ? styles.gradeWarm : styles.gradeCool,
            { opacity: Math.abs(warmthDelta) },
          ]}
        />
      ) : null}

      {Math.abs(contrastDelta) > 0.01 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            contrastDelta > 0
              ? styles.gradeContrastHigh
              : styles.gradeContrastSoft,
            { opacity: Math.abs(contrastDelta) },
          ]}
        />
      ) : null}

      {activeEffectId === 'glitch' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View
            style={[
              styles.glitchBarPink,
              { top: layerH * 0.22, opacity: 0.45 * effectIntensity },
            ]}
          />
          <View
            style={[
              styles.glitchBarCyan,
              { top: layerH * 0.56, opacity: 0.48 * effectIntensity },
            ]}
          />
          <View
            style={[
              styles.glitchBarPurple,
              { top: layerH * 0.74, opacity: 0.36 * effectIntensity },
            ]}
          />
        </View>
      ) : null}

      {activeEffectId === 'blur' ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.blurVeil,
            { opacity: 0.35 + effectIntensity * 0.45 },
          ]}
        />
      ) : null}

      {activeEffectId === 'lightLeaks' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View
            style={[
              styles.leakWarmOrb,
              {
                width: layerW * 0.85,
                height: layerW * 0.85,
                borderRadius: layerW * 0.425,
                opacity: 0.36 * effectIntensity,
              },
            ]}
          />
          <View
            style={[
              styles.leakTealOrb,
              {
                width: layerW * 0.8,
                height: layerW * 0.8,
                borderRadius: layerW * 0.4,
                opacity: 0.34 * effectIntensity,
              },
            ]}
          />
        </View>
      ) : null}

      {activeEffectId === 'vhs' ? (
        <>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {[0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].map(pos => (
              <View
                key={pos}
                style={[
                  styles.vhsScanline,
                  { top: layerH * pos, opacity: 0.2 * effectIntensity },
                ]}
              />
            ))}
          </View>
          <View pointerEvents="none" style={styles.vhsBadge}>
            <Text style={styles.vhsText}>VHS · SP</Text>
          </View>
        </>
      ) : null}

      {activeEffectId === 'motionBlur' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View
            style={[
              styles.motionStreakLeft,
              { opacity: 0.3 * effectIntensity },
            ]}
          />
          <View
            style={[
              styles.motionStreakRight,
              { opacity: 0.3 * effectIntensity },
            ]}
          />
        </View>
      ) : null}

      {activeEffectId === 'cinematic' ? (
        <>
          <View pointerEvents="none" style={styles.cinemaTop} />
          <View pointerEvents="none" style={styles.cinemaBottom} />
        </>
      ) : null}
    </>
  );

  const badgeLabel =
    compareMode === 'before'
      ? 'Original'
      : activeFilter.id !== 'none'
        ? activeFilter.name
        : activeEffectId !== 'none'
          ? activeEffectId
          : 'Original';

  return (
    <View style={styles.stage} testID="filter-live-preview">
      <View style={[styles.frame, { width: w, height: h }]}>
        <Image
          source={
            clip?.thumbnailUri
              ? { uri: clip.thumbnailUri }
              : STITCH_IMAGES.espressoPreview
          }
          style={styles.coverImage}
          resizeMode="cover"
        />

        {clip?.type === 'video' && clip.mediaSourceUri ? (
          <NativeVideoSurface
            sourceUri={clip.mediaSourceUri}
            paused
            seekPositionMs={clip.sourceStartMs}
            volume={0}
            playbackSpeed={clip.playbackSpeed}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {showGraded && compareMode === 'after' ? renderGradeLayers(w, h) : null}

        {compareMode === 'split' ? (
          <>
            <View
              pointerEvents="none"
              style={[styles.splitRightHalf, { left: Math.round(w / 2) }]}>
              {renderGradeLayers(w, h)}
            </View>
            <View
              pointerEvents="none"
              style={[styles.splitDivider, { left: Math.round(w / 2) - 1 }]}
            />
            <View pointerEvents="none" style={styles.splitLabelLeft}>
              <Text style={styles.compareTagText}>BEFORE</Text>
            </View>
            <View pointerEvents="none" style={styles.splitLabelRight}>
              <Text style={styles.compareTagText}>AFTER</Text>
            </View>
          </>
        ) : null}

        {/* Active Preset Badge (top-left, Stitch EffectsColorStudio.html) */}
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>{badgeLabel}</Text>
        </View>

        {/* Original / Compare Toggle Pill (bottom-right, Stitch EffectsColorStudio.html) */}
        <Pressable
          testID="filter-compare-toggle"
          accessibilityRole="button"
          accessibilityLabel="Compare original"
          onPress={onCycleCompareMode}
          style={({ pressed }) => [
            styles.compareBtn,
            compareMode !== 'after' && styles.compareBtnActive,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="compare" size={13} color="#EFF1EE" />
          <Text style={styles.compareBtnText}>
            {compareMode === 'after'
              ? 'Original'
              : compareMode === 'before'
                ? 'Before'
                : 'Split'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  frame: {
    backgroundColor: '#191C1B',
    borderRadius: radii.md,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.floating,
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  splitRightHalf: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  splitDivider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.ochre,
  },
  splitLabelLeft: {
    position: 'absolute',
    bottom: 42,
    left: 8,
    backgroundColor: 'rgba(25, 28, 27, 0.85)',
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  splitLabelRight: {
    position: 'absolute',
    bottom: 42,
    right: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compareTagText: {
    ...typography.overline,
    fontSize: 9,
    color: '#FFFFFF',
  },
  statusPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(25, 28, 27, 0.88)',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: '#EFF1EE',
  },
  compareBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(25, 28, 27, 0.88)',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  compareBtnActive: {
    backgroundColor: colors.primary,
  },
  compareBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: '#EFF1EE',
  },
  btnPressed: {
    opacity: 0.82,
  },
  vhsBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(25, 28, 27, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  vhsText: {
    ...typography.mono,
    fontSize: 10,
    color: '#FBBF24',
  },
  cinemaTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  cinemaBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  blurVeil: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  gradeExposeLight: {
    backgroundColor: '#FFFFFF',
  },
  gradeExposeDark: {
    backgroundColor: '#000000',
  },
  gradeWarm: {
    backgroundColor: '#D97706',
  },
  gradeCool: {
    backgroundColor: '#0F766E',
  },
  gradeContrastHigh: {
    backgroundColor: '#111413',
  },
  gradeContrastSoft: {
    backgroundColor: '#F5F7F4',
  },
  glitchBarPink: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: '#EC4899',
  },
  glitchBarCyan: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#22D3EE',
  },
  glitchBarPurple: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: '#8B5CF6',
  },
  leakWarmOrb: {
    position: 'absolute',
    top: '-18%',
    left: '-22%',
    backgroundColor: '#D97706',
  },
  leakTealOrb: {
    position: 'absolute',
    bottom: '-18%',
    right: '-20%',
    backgroundColor: '#0F766E',
  },
  vhsScanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.2,
    backgroundColor: '#FFFFFF',
  },
  motionStreakLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '28%',
    backgroundColor: '#3B82F6',
  },
  motionStreakRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '28%',
    backgroundColor: '#22D3EE',
  },
});
