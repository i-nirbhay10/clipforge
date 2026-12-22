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
import { AppIcon, StudioGradient, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import { AspectRatioPreset, CanvasBackground } from '../../../../types';
import { triggerHapticSelection } from '../../../../utils';
import { panelStyles } from './panelStyles';

interface CanvasPanelProps {
  aspectRatio: AspectRatioPreset;
  frameRate: 30 | 60;
  canvasBackground: CanvasBackground;
  onSelectAspectRatio: (preset: AspectRatioPreset) => void;
  onSelectFrameRate: (fps: 30 | 60) => void;
  onChangeCanvasBackground: (bg: CanvasBackground) => void;
}

const ASPECT_OPTIONS: ReadonlyArray<{
  preset: AspectRatioPreset;
  hint: string;
  w: number;
  h: number;
}> = [
  { preset: '9:16', hint: 'Reels', w: 13, h: 22 },
  { preset: '16:9', hint: 'Wide', w: 24, h: 14 },
  { preset: '1:1', hint: 'Square', w: 18, h: 18 },
  { preset: '4:5', hint: 'Feed', w: 16, h: 20 },
];

const BG_SOLID_SWATCHES = [
  { hex: '#111413', label: 'Ink' },
  { hex: '#F5F7F4', label: 'Sage' },
  { hex: '#005C55', label: 'Teal' },
  { hex: '#D97706', label: 'Ochre' },
  { hex: '#1E293B', label: 'Slate' },
  { hex: '#466460', label: 'Moss' },
  { hex: '#7D4200', label: 'Amber' },
  { hex: '#FFFFFF', label: 'White' },
];

const BG_GRADIENTS: ReadonlyArray<{
  id: string;
  label: string;
  pair: [string, string];
}> = [
  { id: 'teal_sage', label: 'Teal', pair: ['#005C55', '#173532'] },
  { id: 'warm_ochre', label: 'Amber', pair: ['#D97706', '#7D4200'] },
  { id: 'daylight', label: 'Sage', pair: ['#E8ECE7', '#C5E6E1'] },
  { id: 'midnight', label: 'Obsidian', pair: ['#191C1B', '#0F4C46'] },
  { id: 'sunset', label: 'Coral', pair: ['#B45309', '#4F46E5'] },
];

const BLUR_LEVELS = [
  { label: 'Off', value: 0, radius: 0 },
  { label: 'Soft', value: 0.35, radius: 2 },
  { label: 'Mid', value: 0.65, radius: 5 },
  { label: 'Deep', value: 1, radius: 9 },
] as const;

type BgTab = 'ratio' | 'color' | 'gradient' | 'blur';

export const CanvasPanel = React.memo(function CanvasPanelImpl({
  aspectRatio,
  frameRate,
  canvasBackground,
  onSelectAspectRatio,
  onSelectFrameRate,
  onChangeCanvasBackground,
}: CanvasPanelProps) {
  const [tab, setTab] = useState<BgTab>('ratio');

  return (
    <View style={panelStyles.stack}>
      <View style={panelStyles.subTabRow}>
        {(
          [
            { id: 'ratio', label: 'Ratio', icon: 'aspect' },
            { id: 'color', label: 'Color', icon: 'palette' },
            { id: 'gradient', label: 'Grad', icon: 'sparkles' },
            { id: 'blur', label: 'Blur', icon: 'wand' },
          ] as const
        ).map(item => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              testID={`canvas-tab-${item.id}`}
              onPress={() => {
                triggerHapticSelection();
                setTab(item.id);
              }}
              style={[
                panelStyles.subTabBtn,
                active && panelStyles.subTabBtnActive,
              ]}>
              <AppIcon
                name={item.icon}
                size={12}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  panelStyles.subTabText,
                  active && panelStyles.subTabTextActive,
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'ratio' ? (
        <View style={panelStyles.stack}>
          <View style={panelStyles.sectionGroup}>
            <View style={panelStyles.sectionEyebrowRow}>
              <Text style={panelStyles.sectionEyebrow}>Output Frame</Text>
              <Text style={panelStyles.sectionHint}>Social &amp; widescreen</Text>
            </View>
            {/* Proportional Aspect-Ratio Diagram Cards */}
            <View style={styles.ratioRow}>
            {ASPECT_OPTIONS.map(opt => {
              const active = aspectRatio === opt.preset;
              return (
                <Pressable
                  key={opt.preset}
                  testID={`canvas-ratio-${opt.preset}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectAspectRatio(opt.preset);
                  }}
                  style={[styles.ratioCard, active && styles.ratioCardActive]}>
                  <View style={styles.diagramStage}>
                    <View
                      style={[
                        styles.ratioBox,
                        { width: opt.w, height: opt.h },
                        active && styles.ratioBoxActive,
                      ]}>
                      <View
                        style={[
                          styles.ratioInnerDot,
                          active && styles.ratioInnerDotActive,
                        ]}
                      />
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.ratioLabel,
                      active && styles.ratioLabelActive,
                    ]}>
                    {opt.preset}
                  </Text>
                  <Text style={styles.ratioHint}>{opt.hint}</Text>
                </Pressable>
              );
            })}
          </View>
          </View>

          <View style={styles.fpsRow}>
            <View style={panelStyles.sectionTitleRow}>
              <AppIcon name="gauge" size={14} color={colors.primary} />
              <Text style={panelStyles.sectionTitle}>Frame Rate</Text>
            </View>
            <View style={styles.fpsPills}>
              {([30, 60] as const).map(fps => {
                const active = frameRate === fps;
                return (
                  <Pressable
                    key={fps}
                    testID={`canvas-fps-${fps}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectFrameRate(fps);
                    }}
                    style={[styles.fpsPill, active && styles.fpsPillActive]}>
                    <Text
                      style={[
                        styles.fpsPillText,
                        active && styles.fpsPillTextActive,
                      ]}>
                      {fps} FPS
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}

      {tab === 'color' ? (
        <View style={panelStyles.sectionGroup}>
          <View style={panelStyles.sectionEyebrowRow}>
            <Text style={panelStyles.sectionEyebrow}>Solid Backdrop</Text>
            <Text style={panelStyles.sectionHint}>Fills letterbox edges</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
          {BG_SOLID_SWATCHES.map(item => {
            const active =
              canvasBackground.mode === 'solid' &&
              canvasBackground.color === item.hex;
            return (
              <Pressable
                key={item.hex}
                testID={`canvas-bg-color-${item.hex}`}
                onPress={() => {
                  triggerHapticSelection();
                  onChangeCanvasBackground({
                    ...canvasBackground,
                    mode: 'solid',
                    color: item.hex,
                  });
                }}
                style={[styles.backdropCard, active && styles.backdropCardActive]}>
                <View
                  style={[
                    styles.backdropStage,
                    { backgroundColor: item.hex },
                  ]}>
                  {/* Miniature centered video frame showing letterbox contrast */}
                  <View style={styles.miniVideoInset}>
                    <Image
                      source={STITCH_IMAGES.clipPour}
                      style={styles.miniVideoImg}
                      resizeMode="cover"
                    />
                  </View>
                  {active ? (
                    <View style={panelStyles.thumbCheckBadge}>
                      <AppIcon name="check" size={9} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
                <Text style={styles.backdropLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
      ) : null}

      {tab === 'gradient' ? (
        <View style={panelStyles.sectionGroup}>
          <View style={panelStyles.sectionEyebrowRow}>
            <Text style={panelStyles.sectionEyebrow}>Gradient Backdrop</Text>
            <Text style={panelStyles.sectionHint}>Soft tonal framing</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
          {BG_GRADIENTS.map(item => {
            const active =
              canvasBackground.mode === 'gradient' &&
              canvasBackground.gradientColors[0] === item.pair[0];
            return (
              <Pressable
                key={item.id}
                testID={`canvas-bg-grad-${item.id}`}
                onPress={() => {
                  triggerHapticSelection();
                  onChangeCanvasBackground({
                    ...canvasBackground,
                    mode: 'gradient',
                    gradientColors: item.pair,
                  });
                }}
                style={[styles.backdropCard, active && styles.backdropCardActive]}>
                <View style={styles.backdropStage}>
                  <StudioGradient colors={item.pair} direction="diagonal" />
                  <View style={styles.miniVideoInset}>
                    <Image
                      source={STITCH_IMAGES.clipPour}
                      style={styles.miniVideoImg}
                      resizeMode="cover"
                    />
                  </View>
                  {active ? (
                    <View style={panelStyles.thumbCheckBadge}>
                      <AppIcon name="check" size={9} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
                <Text style={styles.backdropLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
      ) : null}

      {tab === 'blur' ? (
        <View style={panelStyles.stack}>
          <View style={panelStyles.sectionGroup}>
            <View style={panelStyles.sectionEyebrowRow}>
              <Text style={panelStyles.sectionEyebrow}>Blurred Video Fill</Text>
              <Text style={panelStyles.sectionHint}>Soft ambient edges</Text>
            </View>
            {/* Visual Blurred Backdrop Preview Cards */}
            <View style={styles.ratioRow}>
            {BLUR_LEVELS.map(level => {
              const currentBlur =
                canvasBackground.mode === 'blur'
                  ? canvasBackground.blurAmount
                  : 0;
              const active = Math.abs(currentBlur - level.value) < 0.15;
              return (
                <Pressable
                  key={level.label}
                  onPress={() => {
                    triggerHapticSelection();
                    onChangeCanvasBackground({
                      ...canvasBackground,
                      mode: level.value > 0 ? 'blur' : 'solid',
                      blurAmount: level.value,
                    });
                  }}
                  style={[
                    styles.blurCard,
                    active && styles.backdropCardActive,
                  ]}>
                  <View style={styles.blurStage}>
                    <Image
                      source={STITCH_IMAGES.espressoPreview}
                      blurRadius={level.radius}
                      style={styles.miniVideoImg}
                      resizeMode="cover"
                    />
                    <View style={styles.miniVideoInset}>
                      <Image
                        source={STITCH_IMAGES.espressoPreview}
                        style={styles.miniVideoImg}
                        resizeMode="cover"
                      />
                    </View>
                  </View>
                  <Text style={styles.backdropLabel}>{level.label}</Text>
                </Pressable>
              );
            })}
          </View>
          </View>

          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="canvas-bg-blur-slider"
              label="Blur Strength"
              icon="wand"
              value={
                canvasBackground.mode === 'blur'
                  ? canvasBackground.blurAmount
                  : 0
              }
              min={0}
              max={1}
              step={0.05}
              formatValue={v => `${Math.round(v * 100)}%`}
              onChange={blurAmount =>
                onChangeCanvasBackground({
                  ...canvasBackground,
                  mode: blurAmount > 0 ? 'blur' : 'solid',
                  blurAmount,
                })
              }
            />
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  ratioRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ratioCard: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  ratioCardActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.primary,
  },
  diagramStage: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratioBox: {
    borderRadius: 3,
    borderWidth: 1.7,
    borderColor: colors.outline,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratioBoxActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  ratioInnerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderSubtle,
  },
  ratioInnerDotActive: {
    backgroundColor: colors.onPrimary,
  },
  ratioLabel: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  ratioLabelActive: {
    color: colors.onSecondaryContainer,
  },
  ratioHint: {
    ...typography.caption,
    fontSize: 9.5,
    color: colors.textSecondary,
  },
  fpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  fpsPills: {
    flexDirection: 'row',
    gap: 6,
  },
  fpsPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  fpsPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  fpsPillText: {
    ...typography.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
  fpsPillTextActive: {
    color: colors.onPrimary,
    fontWeight: '700',
  },
  backdropCard: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  blurCard: {
    flex: 1,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  backdropCardActive: {
    borderColor: colors.ochre,
    backgroundColor: colors.cardBackground,
  },
  backdropStage: {
    width: 58,
    height: 44,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  blurStage: {
    width: '100%',
    height: 42,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniVideoInset: {
    width: 24,
    height: 30,
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  miniVideoImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  backdropLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
