import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, shadows, typography } from '../../../theme';

export type OnboardingVisualVariant = 'create' | 'tools' | 'share';

interface OnboardingArtworkProps {
  variant: OnboardingVisualVariant;
  size: number;
}

const WAVEFORM_HEIGHTS = [
  0.3, 0.56, 0.86, 0.48, 0.96, 0.72, 0.38, 0.82, 0.62, 0.34, 0.76, 0.5, 0.88,
  0.42,
];

const RULER_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Clipforge Daylight-First Editorial Studio vector-enhanced showcase cards
 * featuring layered depth, Deep Teal primary surfaces, and Warm Ochre focal accents.
 */
export function OnboardingArtwork({ variant, size }: OnboardingArtworkProps) {
  const outerRingSize = Math.round(size * 0.9);
  const svgSize = Math.round(size);

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {/* Soft ambient radial studio glow behind the artwork */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={svgSize} height={svgSize} viewBox="0 0 240 240">
          <Defs>
            <RadialGradient id="artTealGlow" cx="50%" cy="50%" r="48%">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.14} />
              <Stop
                offset="60%"
                stopColor={colors.secondaryContainer}
                stopOpacity={0.18}
              />
              <Stop offset="100%" stopColor={colors.background} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="artOchreGlow" cx="72%" cy="28%" r="32%">
              <Stop offset="0%" stopColor={colors.ochre} stopOpacity={0.14} />
              <Stop offset="100%" stopColor={colors.background} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={240} height={240} fill="url(#artTealGlow)" />
          <Rect x={0} y={0} width={240} height={240} fill="url(#artOchreGlow)" />
          <Circle
            cx={120}
            cy={120}
            r={104}
            stroke={colors.primary}
            strokeOpacity={0.14}
            strokeWidth={1}
            strokeDasharray="5,7"
            fill="none"
          />
        </Svg>
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.frameRing,
          {
            width: outerRingSize,
            height: outerRingSize,
            borderRadius: outerRingSize / 2,
          },
        ]}
      />

      {variant === 'create' ? (
        <View style={styles.variantCenter}>
          <View
            style={[
              styles.tiltedBackCard,
              { width: size * 0.62, height: size * 0.42 },
            ]}
          />
          <View
            style={[
              styles.tiltedMidCard,
              { width: size * 0.6, height: size * 0.4 },
            ]}
          />

          {/* Hero cinema preview card */}
          <View
            style={[
              styles.frontViewport,
              { width: size * 0.74, height: size * 0.48 },
            ]}>
            <StudioGradient
              colors={['#173532', '#0D2220', '#141817']}
              direction="diagonal"
            />

            {/* Top cinema HUD strip */}
            <View style={styles.cinemaTopBar}>
              <View style={styles.cinemaLivePill}>
                <View style={styles.cinemaLiveDot} />
                <Text style={styles.cinemaLiveText}>REC · 9:16</Text>
              </View>
              <Text style={styles.cinemaTimecode}>00:14.2</Text>
            </View>

            {/* Centered luminous play button */}
            <View style={styles.playOrbOuter}>
              <View style={styles.playOrb}>
                <StudioGradient preset="accent" direction="diagonal" />
                <AppIcon name="play" size={20} color="#FFFFFF" />
              </View>
            </View>

            {/* Bottom progress filmstrip */}
            <View style={styles.sprocketRow}>
              <View style={styles.sprocketAccent} />
              <View style={styles.sprocketOchre} />
              <View style={styles.sprocketNeutral} />
            </View>
          </View>

          {/* Floating editorial badge */}
          <View style={styles.floatingClipBadge}>
            <AppIcon name="sparkles" size={11} color={colors.ochre} />
            <Text style={styles.floatingClipText}>Smart Cut</Text>
          </View>
        </View>
      ) : null}

      {variant === 'tools' ? (
        <View
          style={[
            styles.consoleCard,
            { width: size * 0.86, height: size * 0.64 },
          ]}>
          {/* Mini studio timecode ruler */}
          <View style={styles.rulerRow}>
            {RULER_TICKS.map(idx => (
              <View
                key={idx}
                style={[
                  styles.rulerTick,
                  idx % 2 === 0 ? styles.rulerTickMajor : styles.rulerTickMinor,
                ]}
              />
            ))}
          </View>

          {/* V1 main video track with Warm Ochre trim bracket handles */}
          <View style={styles.videoTrackRow}>
            <View style={styles.clipBlockSelected}>
              <StudioGradient preset="accent" direction="horizontal" />
              <View style={styles.miniBracketLeft} />
              <Text style={styles.miniClipTagDark}>V1 · 4K CLIP</Text>
              <View style={styles.miniBracketRight} />
            </View>
            <View style={styles.clipBlockNeutral}>
              <Text style={styles.miniClipTagLight}>02</Text>
            </View>
          </View>

          {/* T1 / Keyframe track */}
          <View style={styles.fxTrack}>
            <View style={styles.keyframeDiamond} />
            <Text style={styles.fxTrackText}>TEXT · KEYFRAMES</Text>
            <View style={styles.keyframeDiamondTeal} />
          </View>

          {/* A1 Warm Ochre audio waveform track */}
          <View style={styles.waveTrack}>
            {WAVEFORM_HEIGHTS.map((ratio, idx) => (
              <View
                key={idx}
                style={[
                  styles.waveBar,
                  idx % 3 === 0 ? styles.waveBarOchre : styles.waveBarOchreSoft,
                  { height: Math.max(4, Math.round(24 * ratio)) },
                ]}
              />
            ))}
          </View>

          {/* Precision Warm Ochre SVG Playhead */}
          <View pointerEvents="none" style={styles.playheadBeam}>
            <Svg width={12} height={12} viewBox="0 0 12 12">
              <Polygon
                points="1,1 11,1 11,6.5 6,11.5 1,6.5"
                fill={colors.ochre}
                stroke="#FFFFFF"
                strokeWidth={1}
              />
            </Svg>
            <View style={styles.playheadNeedle} />
          </View>
        </View>
      ) : null}

      {variant === 'share' ? (
        <View style={styles.shareStage}>
          <View style={styles.shareOrbHalo}>
            <View style={styles.shareOrbOuter}>
              <View style={styles.shareOrbInner}>
                <StudioGradient preset="accent" direction="diagonal" />
                <AppIcon name="export" size={24} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.shareCheckBadge}>
              <AppIcon name="check" size={11} color="#FFFFFF" />
            </View>
          </View>

          <View
            style={[
              styles.exportCard,
              { width: size * 0.78, height: size * 0.36 },
            ]}>
            <View style={styles.exportHeaderRow}>
              <View style={styles.exportChipAccent}>
                <Text style={styles.exportChipAccentText}>4K · 60 FPS</Text>
              </View>
              <View style={styles.exportChipOchre}>
                <Text style={styles.exportChipOchreText}>MP4</Text>
              </View>
              <Text style={styles.exportPctText}>100%</Text>
            </View>
            <View style={styles.exportBarTrack}>
              <View style={styles.exportBarFill}>
                <StudioGradient preset="accent" direction="horizontal" />
              </View>
            </View>
            <Text style={styles.exportReadyCaption}>
              Saved to Android Gallery · Ready to share
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  frameRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  variantCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tiltedBackCard: {
    position: 'absolute',
    borderRadius: radii.md,
    backgroundColor: colors.secondaryContainer,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    transform: [{ rotate: '-8deg' }, { translateX: -16 }, { translateY: -8 }],
  },
  tiltedMidCard: {
    position: 'absolute',
    borderRadius: radii.md,
    backgroundColor: colors.trackAudio,
    borderWidth: 1,
    borderColor: colors.ochreBorder,
    transform: [{ rotate: '6deg' }, { translateX: 15 }, { translateY: 9 }],
  },
  frontViewport: {
    borderRadius: radii.lg,
    backgroundColor: colors.canvasSurface,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 12,
    ...shadows.elevated,
  },
  cinemaTopBar: {
    position: 'absolute',
    top: 9,
    left: 11,
    right: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cinemaLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  cinemaLiveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.ochre,
  },
  cinemaLiveText: {
    ...typography.mono,
    fontSize: 7.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cinemaTimecode: {
    ...typography.mono,
    fontSize: 8.5,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  playOrbOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOrb: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
    overflow: 'hidden',
  },
  sprocketRow: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 6,
  },
  sprocketAccent: {
    flex: 2.2,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#80D5CB',
  },
  sprocketOchre: {
    flex: 1.1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ochre,
  },
  sprocketNeutral: {
    flex: 2,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  floatingClipBadge: {
    position: 'absolute',
    bottom: -14,
    right: -6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.ochreBorder,
    ...shadows.card,
  },
  floatingClipText: {
    ...typography.caption,
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  consoleCard: {
    borderRadius: radii.lg,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    ...shadows.elevated,
  },
  rulerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    paddingBottom: 2,
  },
  rulerTick: {
    width: 1.25,
    backgroundColor: colors.outline,
  },
  rulerTickMajor: {
    height: 8,
  },
  rulerTickMinor: {
    height: 4,
    opacity: 0.55,
  },
  videoTrackRow: {
    flexDirection: 'row',
    gap: 6,
    height: 30,
  },
  clipBlockSelected: {
    flex: 3.2,
    borderRadius: radii.xs,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.ochre,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  miniBracketLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: colors.ochre,
  },
  miniBracketRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: colors.ochre,
  },
  clipBlockNeutral: {
    flex: 1.5,
    borderRadius: radii.xs,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  miniClipTagDark: {
    ...typography.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  miniClipTagLight: {
    ...typography.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  fxTrack: {
    height: 22,
    marginHorizontal: 10,
    borderRadius: radii.xs,
    backgroundColor: colors.trackText,
    borderWidth: 1,
    borderColor: colors.trackTextBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  fxTrackText: {
    ...typography.overline,
    fontSize: 7.5,
    color: colors.onSecondaryContainer,
  },
  keyframeDiamond: {
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: colors.ochre,
    transform: [{ rotate: '45deg' }],
  },
  keyframeDiamondTeal: {
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: colors.primary,
    transform: [{ rotate: '45deg' }],
  },
  waveTrack: {
    height: 30,
    borderRadius: radii.xs,
    backgroundColor: colors.trackAudio,
    borderWidth: 1,
    borderColor: colors.trackAudioBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },
  waveBarOchre: {
    backgroundColor: colors.ochre,
  },
  waveBarOchreSoft: {
    backgroundColor: colors.ochre,
    opacity: 0.45,
  },
  playheadBeam: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    left: '56%',
    marginLeft: -6,
    width: 12,
    alignItems: 'center',
  },
  playheadNeedle: {
    width: 2,
    flex: 1,
    backgroundColor: colors.ochre,
    marginTop: -2,
  },
  shareStage: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  shareOrbHalo: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareOrbOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.secondaryContainer,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  shareOrbInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shareCheckBadge: {
    position: 'absolute',
    bottom: 0,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ochre,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportCard: {
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    justifyContent: 'space-between',
    ...shadows.elevated,
  },
  exportHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exportChipAccent: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  exportChipAccentText: {
    ...typography.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  exportChipOchre: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.trackAudio,
    borderWidth: 0.75,
    borderColor: colors.ochreBorder,
  },
  exportChipOchreText: {
    ...typography.mono,
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.tertiary,
  },
  exportPctText: {
    marginLeft: 'auto',
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.primary,
  },
  exportBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  exportBarFill: {
    width: '100%',
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  exportReadyCaption: {
    ...typography.caption,
    fontSize: 9.5,
    color: colors.textSecondary,
  },
});
