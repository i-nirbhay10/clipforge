import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppIcon, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { FONT_PRESETS } from '../../../text/data/textPresets';
import { panelStyles } from './panelStyles';
import { MiniAnimationThumb } from './VisualThumbnails';

interface TextCaptionsPanelProps {
  mode: 'text' | 'captions';
  onAddText: (
    content: string,
    color: string,
    isCaption: boolean,
    fontFamily?: string,
    animation?: string,
    fontSize?: number,
  ) => void;
  onGenerateAutoCaptions: () => void;
  onOpenTextStudio: (mode: 'text' | 'captions') => void;
}

const TEXT_COLORS = [
  '#FFFFFF',
  '#D97706',
  '#005C55',
  '#FDE047',
  '#38BDF8',
  '#191C1B',
];

const TEXT_FONTS = FONT_PRESETS.map(preset => ({
  id: preset.fontFamily,
  label: preset.label.split(' ')[0] ?? preset.label,
  sample: preset.id === 'mono' ? '01' : 'Aa',
}));

const TEXT_ANIMS = [
  { id: 'none', label: 'Static', thumbPreset: 'none' },
  { id: 'fade', label: 'Fade', thumbPreset: 'Fade In' },
  { id: 'pop', label: 'Pop', thumbPreset: 'Pop' },
  { id: 'slideUp', label: 'Slide', thumbPreset: 'Slide Up' },
  { id: 'typewriter', label: 'Pulse', thumbPreset: 'Pulse' },
] as const;

const TEXT_TEMPLATES = [
  {
    id: 'cinema',
    label: 'Cinema',
    preview: 'TITLE',
    sampleContent: 'CINEMATIC SCENE',
    bg: '#141716',
    fg: '#FDE047',
    font: 'serif',
    anim: 'fade',
  },
  {
    id: 'vlog',
    label: 'Vlog',
    preview: 'DAY 01',
    sampleContent: 'MORNING VLOG',
    bg: '#005C55',
    fg: '#FFFFFF',
    font: 'System',
    anim: 'pop',
  },
  {
    id: 'ochre_tag',
    label: 'Stamp',
    preview: 'NEW',
    sampleContent: 'HIGHLIGHT',
    bg: '#D97706',
    fg: '#FFFFFF',
    font: 'System',
    anim: 'slideUp',
  },
  {
    id: 'timecode',
    label: 'Mono',
    preview: '00:14',
    sampleContent: 'KYOTO · 24FPS',
    bg: '#1F2422',
    fg: '#A3FAEF',
    font: 'monospace',
    anim: 'typewriter',
  },
] as const;

export const TextCaptionsPanel = React.memo(function TextCaptionsPanelImpl({
  mode,
  onAddText,
  onGenerateAutoCaptions,
  onOpenTextStudio,
}: TextCaptionsPanelProps) {
  const isCaption = mode === 'captions';
  const [draft, setDraft] = useState('');
  const [color, setColor] = useState('#FFFFFF');
  const [fontFamily, setFontFamily] = useState('System');
  const [animation, setAnimation] = useState('fade');
  const [fontSize, setFontSize] = useState(isCaption ? 18 : 24);

  const handleSubmit = () => {
    const cleaned =
      draft.trim() || (isCaption ? 'Auto caption cue' : 'Clipforge Title');
    triggerHapticImpact();
    onAddText(cleaned, color, isCaption, fontFamily, animation, fontSize);
    setDraft('');
  };

  return (
    <View style={panelStyles.stack}>
      {/* Inline Text / Caption Input */}
      <View style={panelStyles.inlineInputRow}>
        <TextInput
          testID="editor-text-input"
          value={draft}
          onChangeText={setDraft}
          placeholder={
            isCaption ? 'Type caption subtitle...' : 'Type title overlay...'
          }
          placeholderTextColor={colors.textMuted}
          style={panelStyles.textInput}
        />
        <Pressable
          testID="editor-add-text-submit"
          onPress={handleSubmit}
          style={panelStyles.submitBtn}>
          <AppIcon name="plus" size={14} color={colors.onPrimary} />
          <Text style={panelStyles.submitBtnText}>
            {isCaption ? 'Cue' : 'Add'}
          </Text>
        </Pressable>
      </View>

      {/* Auto-Captions Quick Generator */}
      {isCaption ? (
        <Pressable
          testID="editor-auto-captions-btn"
          onPress={() => {
            triggerHapticImpact();
            onGenerateAutoCaptions();
          }}
          style={[panelStyles.actionChip, panelStyles.actionChipPrimary]}>
          <AppIcon name="captions" size={14} color={colors.onPrimary} />
          <Text style={panelStyles.actionChipTextOnPrimary}>
            Generate Timed Auto-Captions
          </Text>
        </Pressable>
      ) : null}

      {/* Visual Text Templates & Typography */}
      <View style={panelStyles.sectionGroup}>
        <View style={panelStyles.sectionEyebrowRow}>
          <Text style={panelStyles.sectionEyebrow}>Presets &amp; Typeface</Text>
          <Text style={panelStyles.sectionHint}>1-tap styled drop</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={panelStyles.horizontalRow}>
        {TEXT_TEMPLATES.map(tpl => (
          <Pressable
            key={tpl.id}
            testID={`text-template-${tpl.id}`}
            onPress={() => {
              triggerHapticImpact();
              setColor(tpl.fg);
              setFontFamily(tpl.font);
              setAnimation(tpl.anim);
              onAddText(
                draft.trim() || tpl.sampleContent,
                tpl.fg,
                isCaption,
                tpl.font,
                tpl.anim,
                fontSize,
              );
              setDraft('');
            }}
            style={styles.templateCard}>
            <View style={[styles.templateStage, { backgroundColor: tpl.bg }]}>
              <Text
                numberOfLines={1}
                style={[
                  styles.templatePreview,
                  { color: tpl.fg, fontFamily: tpl.font },
                ]}>
                {tpl.preview}
              </Text>
            </View>
            <Text style={styles.cardLabel}>{tpl.label}</Text>
          </Pressable>
        ))}

        <View style={styles.divider} />

        {/* Visual Aa Font-Style Preview Cards */}
        {TEXT_FONTS.map(f => {
          const active = fontFamily === f.id;
          return (
            <Pressable
              key={f.id}
              testID={`text-font-${f.id}`}
              onPress={() => {
                triggerHapticSelection();
                setFontFamily(f.id);
              }}
              style={[styles.fontCard, active && styles.fontCardActive]}>
              <View
                style={[styles.fontStage, active && styles.fontStageActive]}>
                <Text
                  style={[
                    styles.fontSample,
                    { fontFamily: f.id },
                    active && styles.fontSampleActive,
                  ]}>
                  {f.sample}
                </Text>
              </View>
              <Text
                style={[styles.cardLabel, active && styles.cardLabelActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
        </ScrollView>
      </View>

      {/* Font Size Selector */}
      <StudioSlider
        testID="editor-text-size-slider"
        label="Font Size"
        icon="text"
        value={fontSize}
        min={10}
        max={72}
        step={1}
        formatValue={v => `${Math.round(v)} pt`}
        presets={[
          { label: '16', value: 16 },
          { label: '24', value: 24 },
          { label: '36', value: 36 },
          { label: '52', value: 52 },
        ]}
        onChange={val => setFontSize(Math.round(val))}
      />

      {/* Color Swatches Row */}
      <View style={panelStyles.sectionGroup}>
        <Text style={panelStyles.sectionEyebrow}>Text Color</Text>
        <View style={styles.controlsRow}>
          <View style={panelStyles.swatchRow}>
          {TEXT_COLORS.map(swatch => {
            const active = swatch === color;
            return (
              <Pressable
                key={swatch}
                testID={`text-swatch-${swatch}`}
                onPress={() => {
                  triggerHapticSelection();
                  setColor(swatch);
                }}
                style={[
                  panelStyles.colorSwatch,
                  styles.swatchCenter,
                  { backgroundColor: swatch },
                  active && panelStyles.colorSwatchActive,
                ]}>
                {active ? (
                  <AppIcon
                    name="check"
                    size={12}
                    color={swatch === '#FFFFFF' || swatch === '#FDE047' ? '#191C1B' : '#FFFFFF'}
                  />
                ) : null}
              </Pressable>
            );
          })}
          </View>
        </View>
      </View>

      {/* Visual Animated Text Motion Strip */}
      <View style={panelStyles.sectionGroup}>
        <Text style={panelStyles.sectionEyebrow}>Entrance Motion</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={panelStyles.horizontalRow}>
        {TEXT_ANIMS.map(a => {
          const active = animation === a.id;
          return (
            <Pressable
              key={a.id}
              testID={`text-anim-${a.id}`}
              onPress={() => {
                triggerHapticSelection();
                setAnimation(a.id);
              }}
              style={[styles.animCard, active && styles.animCardActive]}>
              <MiniAnimationThumb
                kind={a.id === 'typewriter' ? 'loop' : 'entrance'}
                preset={a.thumbPreset}
                active={active}
              />
              <Text
                style={[styles.cardLabel, active && styles.cardLabelActive]}>
                {a.label}
              </Text>
            </Pressable>
          );
        })}
        </ScrollView>
      </View>

      <Pressable
        testID={`open-text-studio-${mode}`}
        onPress={() => {
          triggerHapticSelection();
          onOpenTextStudio(mode);
        }}
        style={panelStyles.studioLinkBtn}>
        <View style={panelStyles.sectionTitleRow}>
          <AppIcon
            name={isCaption ? 'captions' : 'text'}
            size={14}
            color={colors.onSecondaryContainer}
          />
          <Text style={panelStyles.studioLinkText}>
            {isCaption
              ? 'Edit Timed Subtitle List'
              : 'Fine-Tune Stroke, Shadow & Layout'}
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
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatchCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateCard: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    gap: 4,
  },
  templateStage: {
    width: 58,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  templatePreview: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  fontCard: {
    width: 58,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  fontCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.cardBackground,
  },
  fontStage: {
    width: 48,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontStageActive: {
    backgroundColor: colors.secondaryContainer,
  },
  fontSample: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fontSampleActive: {
    color: colors.onSecondaryContainer,
  },
  animCard: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  animCardActive: {
    borderColor: colors.ochre,
    backgroundColor: colors.cardBackground,
  },
  cardLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cardLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: colors.borderSubtle,
    alignSelf: 'center',
    marginHorizontal: 2,
  },
});
