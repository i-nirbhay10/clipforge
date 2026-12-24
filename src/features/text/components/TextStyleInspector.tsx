import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AppIcon,
  AppIconName,
  StudioGradient,
  StudioSlider,
} from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { TextOverlayStyle, TimelineClip } from '../../../types';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import {
  CANVAS_ALIGN_X,
  CANVAS_ALIGN_Y,
  DEFAULT_LINE_HEIGHT_MULTIPLIER,
  normalizeSignedAngle,
} from '../../editor';
import {
  BACKGROUND_PRESETS,
  FONT_PRESETS,
  OUTLINE_PRESETS,
  TEXT_ANIMATION_PRESETS,
  TEXT_COLOR_SWATCHES,
} from '../data/textPresets';

export type TextInspectorTab =
  | 'content'
  | 'font'
  | 'style'
  | 'animate'
  | 'layout'
  | 'subtitles';

interface TextStyleInspectorProps {
  activeTab: TextInspectorTab;
  selectedClip: TimelineClip | null;
  allTextClips: TimelineClip[];
  onSelectTab: (tab: TextInspectorTab) => void;
  onUpdateStyle: (patch: Partial<TextOverlayStyle>) => void;
  onUpdatePosition: (x?: number, y?: number) => void;
  onUpdateRotation: (rotationDeg: number) => void;
  onSelectSubtitleClip: (clipId: string) => void;
  onEditSubtitleText: (clipId: string, content: string) => void;
  onTriggerAutoCaptions: () => void;
  onReplayAnimation: () => void;
}

const INSPECTOR_TABS: readonly {
  id: TextInspectorTab;
  label: string;
  icon: AppIconName;
}[] = [
  { id: 'content', label: 'Text', icon: 'edit' },
  { id: 'font', label: 'Font', icon: 'text' },
  { id: 'style', label: 'Style', icon: 'sliders' },
  { id: 'animate', label: 'Animate', icon: 'sparkles' },
  { id: 'layout', label: 'Layout', icon: 'aspect' },
  { id: 'subtitles', label: 'Subtitles', icon: 'captions' },
] as const;

const SIZE_PRESETS = [14, 18, 22, 26, 32, 42, 56];
const ROTATION_PRESETS = [-30, -15, 0, 15, 30, 90];

export const TextStyleInspector = React.memo(function TextStyleInspectorImpl({
  activeTab,
  selectedClip,
  allTextClips,
  onSelectTab,
  onUpdateStyle,
  onUpdatePosition,
  onUpdateRotation,
  onSelectSubtitleClip,
  onEditSubtitleText,
  onTriggerAutoCaptions,
  onReplayAnimation,
}: TextStyleInspectorProps) {
  const style = selectedClip?.textStyle ?? null;

  return (
    <View style={styles.wrapper} testID="text-style-inspector">
      {/* Compact Icon + Label Tab Strip */}
      <View style={styles.tabBarWrap}>
        <StudioGradient preset="surfaceHeader" direction="vertical" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}>
          {INSPECTOR_TABS.map(tab => {
            const isActive = tab.id === activeTab;
            return (
              <Pressable
                key={tab.id}
                testID={`text-inspector-tab-${tab.id}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  triggerHapticSelection();
                  onSelectTab(tab.id);
                }}
                style={[styles.tabPill, isActive && styles.tabPillActive]}>
                {isActive ? (
                  <StudioGradient preset="accent" direction="diagonal" />
                ) : null}
                <AppIcon
                  name={tab.icon}
                  size={13}
                  color={isActive ? colors.textOnAccent : colors.textSecondary}
                />
                <Text
                  style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Active Inspector Panel */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}>
        {activeTab === 'subtitles' ? (
          <View style={styles.sectionGap} testID="subtitle-editor-panel">
            <View style={styles.autoCapCard}>
              <StudioGradient preset="accentSoft" direction="horizontal" />
              <View style={styles.autoCapCopy}>
                <Text style={styles.autoCapTitle}>Auto Captions</Text>
                <Text style={styles.autoCapSub}>
                  Create timed subtitle cues across your video to edit and style
                  below.
                </Text>
              </View>
              <Pressable
                testID="generate-auto-captions-button"
                onPress={() => {
                  triggerHapticImpact();
                  onTriggerAutoCaptions();
                }}
                style={styles.autoCapBtn}>
                <StudioGradient preset="accent" direction="diagonal" />
                <AppIcon name="sparkles" size={13} color={colors.textOnAccent} />
                <Text style={styles.autoCapBtnText}>Generate</Text>
              </Pressable>
            </View>

            {allTextClips.length === 0 ? (
              <Text style={styles.emptyHint}>
                No text or subtitle cues yet. Tap Add Text or Generate Auto
                Captions above.
              </Text>
            ) : (
              allTextClips.map((cue, index) => {
                const isSelected = cue.id === selectedClip?.id;
                return (
                  <Pressable
                    key={cue.id}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectSubtitleClip(cue.id);
                    }}
                    style={[
                      styles.cueRow,
                      isSelected && styles.cueRowSelected,
                    ]}>
                    {isSelected ? (
                      <StudioGradient preset="accentSoft" direction="horizontal" />
                    ) : null}
                    <Text style={styles.cueTime}>
                      #{index + 1} · {formatTimecode(cue.timelineStartMs)} –{' '}
                      {formatTimecode(
                        cue.timelineStartMs + cue.timelineDurationMs,
                      )}
                    </Text>
                    <TextInput
                      testID={`subtitle-cue-input-${cue.id}`}
                      value={cue.textStyle?.content ?? ''}
                      onFocus={() => onSelectSubtitleClip(cue.id)}
                      onChangeText={val => onEditSubtitleText(cue.id, val)}
                      placeholder="Edit subtitle line..."
                      placeholderTextColor={colors.textMuted}
                      style={styles.cueInput}
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        ) : !selectedClip || !style ? (
          <Text style={styles.emptyHint}>
            Tap Add Text above or select a block on the text timeline to edit
            typography, colors, animations, and placement.
          </Text>
        ) : (
          <>
            {activeTab === 'content' ? (
              <View style={styles.sectionGap}>
                <TextInput
                  testID="text-content-input"
                  value={style.content}
                  onChangeText={content => onUpdateStyle({ content })}
                  placeholder="Enter your title or caption..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={styles.contentInput}
                />

                <View style={styles.formatRow}>
                  <Pressable
                    testID="text-bold-toggle"
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateStyle({ isBold: !style.isBold });
                    }}
                    style={[
                      styles.formatBtn,
                      style.isBold && styles.formatBtnActive,
                    ]}>
                    {style.isBold ? (
                      <StudioGradient preset="accent" direction="diagonal" />
                    ) : null}
                    <Text
                      style={[
                        styles.boldIconText,
                        style.isBold && styles.textOnAccent,
                      ]}>
                      B
                    </Text>
                  </Pressable>

                  <Pressable
                    testID="text-italic-toggle"
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateStyle({ isItalic: !style.isItalic });
                    }}
                    style={[
                      styles.formatBtn,
                      style.isItalic && styles.formatBtnActive,
                    ]}>
                    {style.isItalic ? (
                      <StudioGradient preset="accent" direction="diagonal" />
                    ) : null}
                    <Text
                      style={[
                        styles.italicIconText,
                        style.isItalic && styles.textOnAccent,
                      ]}>
                      I
                    </Text>
                  </Pressable>

                  {(['left', 'center', 'right'] as const).map(align => {
                    const active = style.alignment === align;
                    return (
                      <Pressable
                        key={align}
                        testID={`text-align-${align}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateStyle({ alignment: align });
                        }}
                        style={[
                          styles.alignBtn,
                          active && styles.formatBtnActive,
                        ]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {align}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {activeTab === 'font' ? (
              <View style={styles.sectionGap}>
                <Text style={styles.fieldLabel}>Font Family</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}>
                  {FONT_PRESETS.map(font => {
                    const active = style.fontFamily === font.fontFamily;
                    return (
                      <Pressable
                        key={font.id}
                        testID={`font-preset-${font.id}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateStyle({ fontFamily: font.fontFamily });
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            { fontFamily: font.fontFamily },
                            active && styles.textOnAccent,
                          ]}>
                          {font.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.sizeHeader}>
                  <Text style={styles.fieldLabel}>Font Size</Text>
                  <Text testID="text-font-size-value" style={styles.monoVal}>
                    {style.fontSize}px
                  </Text>
                </View>

                <StudioSlider
                  label="Size"
                  icon="text"
                  value={style.fontSize}
                  min={10}
                  max={72}
                  step={1}
                  formatValue={v => `${Math.round(v)}px`}
                  onChange={nextSize =>
                    onUpdateStyle({ fontSize: Math.round(nextSize) })
                  }
                />

                <View style={styles.sizeControlRow}>
                  <Pressable
                    testID="font-size-decrease"
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateStyle({
                        fontSize: Math.max(10, style.fontSize - 2),
                      });
                    }}
                    style={styles.stepBtn}>
                    <AppIcon name="minus" size={14} color={colors.textPrimary} />
                  </Pressable>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}>
                    {SIZE_PRESETS.map(size => {
                      const active = style.fontSize === size;
                      return (
                        <Pressable
                          key={size}
                          testID={`font-size-${size}`}
                          onPress={() => {
                            triggerHapticSelection();
                            onUpdateStyle({ fontSize: size });
                          }}
                          style={[styles.chip, active && styles.chipActive]}>
                          {active ? (
                            <StudioGradient preset="accent" direction="diagonal" />
                          ) : null}
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.textOnAccent,
                            ]}>
                            {size}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <Pressable
                    testID="font-size-increase"
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateStyle({
                        fontSize: Math.min(72, style.fontSize + 2),
                      });
                    }}
                    style={styles.stepBtn}>
                    <AppIcon name="plus" size={14} color={colors.textPrimary} />
                  </Pressable>
                </View>

                <StudioSlider
                  testID="text-letter-spacing-slider"
                  label="Letter Spacing"
                  icon="text"
                  value={style.letterSpacing ?? 0}
                  min={-2}
                  max={10}
                  step={0.5}
                  formatValue={v =>
                    `${v > 0 ? '+' : ''}${v.toFixed(1).replace(/\.0$/, '')}`
                  }
                  presets={[
                    { label: 'Tight', value: -1 },
                    { label: '0', value: 0 },
                    { label: '+3', value: 3 },
                    { label: '+6', value: 6 },
                  ]}
                  onChange={letterSpacing =>
                    onUpdateStyle({
                      letterSpacing: Number(letterSpacing.toFixed(1)),
                    })
                  }
                />

                <StudioSlider
                  testID="text-line-height-slider"
                  label="Line Height"
                  icon="list"
                  value={
                    style.lineHeightMultiplier ?? DEFAULT_LINE_HEIGHT_MULTIPLIER
                  }
                  min={0.9}
                  max={2.0}
                  step={0.05}
                  formatValue={v => `${v.toFixed(2)}×`}
                  presets={[
                    { label: '1.0×', value: 1.0 },
                    { label: '1.24×', value: DEFAULT_LINE_HEIGHT_MULTIPLIER },
                    { label: '1.5×', value: 1.5 },
                    { label: '1.8×', value: 1.8 },
                  ]}
                  onChange={lineHeightMultiplier =>
                    onUpdateStyle({
                      lineHeightMultiplier: Number(
                        lineHeightMultiplier.toFixed(2),
                      ),
                    })
                  }
                />
              </View>
            ) : null}

            {activeTab === 'style' ? (
              <View style={styles.sectionGap}>
                <Text style={styles.fieldLabel}>Text Color</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.swatchRow}>
                  {TEXT_COLOR_SWATCHES.map(hex => (
                    <Pressable
                      key={hex}
                      testID={`text-color-${hex}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onUpdateStyle({ color: hex });
                      }}
                      style={[
                        styles.swatch,
                        { backgroundColor: hex },
                        style.color === hex && styles.swatchActive,
                      ]}
                    />
                  ))}
                </ScrollView>

                <Text style={styles.fieldLabel}>Background</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}>
                  {BACKGROUND_PRESETS.map(bg => {
                    const active = style.backgroundColor === bg.value;
                    return (
                      <Pressable
                        key={bg.id}
                        testID={`text-bg-${bg.id}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateStyle({ backgroundColor: bg.value });
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {bg.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text style={styles.fieldLabel}>Outline</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}>
                  {OUTLINE_PRESETS.map(outline => {
                    const active = style.strokeColor === outline.strokeColor;
                    return (
                      <Pressable
                        key={outline.id}
                        testID={`text-outline-${outline.id}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateStyle({
                            strokeColor: outline.strokeColor,
                            strokeWidth: outline.strokeWidth,
                          });
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {outline.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {activeTab === 'animate' ? (
              <View style={styles.sectionGap}>
                <View style={styles.sizeHeader}>
                  <Text style={styles.fieldLabel}>Animation Presets</Text>
                  <Pressable
                    onPress={() => {
                      triggerHapticImpact();
                      onReplayAnimation();
                    }}
                    style={styles.replayBtn}>
                    <AppIcon name="play" size={11} color={colors.accent} />
                    <Text style={styles.replayLink}>Replay</Text>
                  </Pressable>
                </View>
                <View style={styles.animGrid}>
                  {TEXT_ANIMATION_PRESETS.map(anim => {
                    const active = (style.animation ?? 'none') === anim.id;
                    return (
                      <Pressable
                        key={anim.id}
                        testID={`text-anim-${anim.id}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateStyle({ animation: anim.id });
                          onReplayAnimation();
                        }}
                        style={[styles.animChip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {anim.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {activeTab === 'layout' ? (
              <View style={styles.sectionGap}>
                <View style={styles.sizeHeader}>
                  <Text style={styles.fieldLabel}>Horizontal Alignment</Text>
                  <Text style={styles.monoVal}>
                    X {Math.round(selectedClip.transform.position.x * 100)}% · Y{' '}
                    {Math.round(selectedClip.transform.position.y * 100)}%
                  </Text>
                </View>
                <View style={styles.chipRowWrap}>
                  {(
                    [
                      { id: 'left', label: 'Left', x: CANVAS_ALIGN_X.left },
                      {
                        id: 'center',
                        label: 'Center',
                        x: CANVAS_ALIGN_X.center,
                      },
                      { id: 'right', label: 'Right', x: CANVAS_ALIGN_X.right },
                    ] as const
                  ).map(item => {
                    const active =
                      Math.abs(selectedClip.transform.position.x - item.x) <
                      0.04;
                    return (
                      <Pressable
                        key={item.id}
                        testID={`pos-h-${item.id}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdatePosition(item.x, undefined);
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Vertical Alignment</Text>
                <View style={styles.chipRowWrap}>
                  {(
                    [
                      { id: 'pos-top', label: 'Top', y: CANVAS_ALIGN_Y.top },
                      {
                        id: 'pos-center',
                        label: 'Middle',
                        y: CANVAS_ALIGN_Y.middle,
                      },
                      {
                        id: 'pos-bottom',
                        label: 'Bottom',
                        y: CANVAS_ALIGN_Y.bottom,
                      },
                    ] as const
                  ).map(item => {
                    const active =
                      Math.abs(selectedClip.transform.position.y - item.y) <
                      0.04;
                    return (
                      <Pressable
                        key={item.id}
                        testID={item.id}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdatePosition(undefined, item.y);
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.sizeHeader}>
                  <Text style={styles.fieldLabel}>Rotation</Text>
                  <Text testID="text-rotation-value" style={styles.monoVal}>
                    {normalizeSignedAngle(selectedClip.transform.rotationDeg)}°
                  </Text>
                </View>

                <StudioSlider
                  label="Angle"
                  icon="rotate"
                  value={normalizeSignedAngle(selectedClip.transform.rotationDeg)}
                  min={-180}
                  max={180}
                  step={1}
                  formatValue={v => `${Math.round(v)}°`}
                  onChange={deg => onUpdateRotation(Math.round(deg))}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}>
                  {ROTATION_PRESETS.map(deg => {
                    const active =
                      normalizeSignedAngle(
                        selectedClip.transform.rotationDeg,
                      ) === deg;
                    return (
                      <Pressable
                        key={deg}
                        testID={`text-rotate-${deg}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onUpdateRotation(deg);
                        }}
                        style={[styles.chip, active && styles.chipActive]}>
                        {active ? (
                          <StudioGradient preset="accent" direction="diagonal" />
                        ) : null}
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.textOnAccent,
                          ]}>
                          {deg}°
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabBarWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  tabRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    gap: 6,
  },
  tabPill: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  tabPillActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  tabText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sectionGap: {
    gap: 8,
  },
  emptyHint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
    lineHeight: 17,
  },
  contentInput: {
    minHeight: 54,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    color: colors.textPrimary,
    ...typography.body,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 6,
  },
  formatBtn: {
    width: 44,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  alignBtn: {
    flex: 1,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  formatBtnActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  boldIconText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  italicIconText: {
    fontSize: 15,
    fontStyle: 'italic',
    fontWeight: '700',
    color: colors.textPrimary,
  },
  textOnAccent: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  fieldLabel: {
    ...typography.overline,
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sizeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monoVal: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  replayLink: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.accent,
  },
  sizeControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    gap: 6,
  },
  chipRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  chipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    textTransform: 'capitalize',
  },
  swatchRow: {
    gap: spacing.sm,
    paddingVertical: 4,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  swatchActive: {
    borderColor: colors.accent,
    borderWidth: 3,
  },
  animGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  animChip: {
    width: '31.5%',
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  autoCapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: 11,
    overflow: 'hidden',
  },
  autoCapCopy: {
    flex: 1,
  },
  autoCapTitle: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  autoCapSub: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  autoCapBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  autoCapBtnText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  cueRow: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 9,
    gap: 4,
    overflow: 'hidden',
  },
  cueRowSelected: {
    borderColor: colors.accentBorder,
  },
  cueTime: {
    ...typography.mono,
    fontSize: 10,
    color: colors.accent,
  },
  cueInput: {
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 13,
    paddingVertical: 2,
  },
});
