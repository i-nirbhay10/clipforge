import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppIcon,
  AppIconName,
  ModalSizePreset,
  StudioModal,
  StudioSlider,
} from '../../../../components';
import {
  MAX_TRACK_VOLUME,
  MIN_TRACK_VOLUME,
  TRACK_VOLUME_STEP,
} from '../../../../store/slices/projectsSlice';
import { colors, radii } from '../../../../theme';
import {
  ClipAnimation,
  ColorGradingSettings,
  TextOverlayStyle,
  TimelineClip,
  Vec2,
} from '../../../../types';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { FONT_PRESETS } from '../../../text/data/textPresets';
import { AudioWaveformBar } from '../../../timeline/components/AudioWaveformBar';
import {
  CANVAS_ALIGN_X,
  CANVAS_ALIGN_Y,
  DEFAULT_LINE_HEIGHT_MULTIPLIER,
  normalizeSignedAngle,
} from '../../utils/canvasSnap';
import { ContextActionId } from '../EditorBottomToolbar';
import { panelStyles } from './panelStyles';
import {
  MiniAnimationThumb,
  MiniTransitionThumb,
  SvgAlignThumb,
  SvgPipPositionThumb,
} from './VisualThumbnails';

interface ContextInspectorPanelProps {
  action: ContextActionId | null;
  clip: TimelineClip | null;
  onClose: () => void;
  // Audio context actions
  onTrimClip: (edge: 'start' | 'end', deltaMs: number) => void;
  onChangeAudioVolume: (volume: number) => void;
  onChangeAudioFade: (fadeInMs: number, fadeOutMs: number) => void;
  onSelectAudioFx: (fxId: string) => void;
  // Text context actions
  onUpdateTextStyle: (patch: Partial<TextOverlayStyle>) => void;
  // Sticker & Overlay context actions
  onChangeScale: (scale: number) => void;
  onRotate90: () => void;
  onChangeRotation?: (rotationDeg: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onChangePosition: (pos: Partial<Vec2>) => void;
  onUpdateAnimation: (patch: Partial<ClipAnimation>) => void;
  // Effects & Filters context actions
  onChangeFxIntensity: (intensity: number) => void;
  onChangeColorGrading: (patch: Partial<ColorGradingSettings>) => void;
  // Transition seam context actions
  onApplyTransition?: (
    transitionType: string,
    durationMs: number,
    applyToAll?: boolean,
  ) => void;
}

const AUDIO_FX_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  icon: AppIconName;
}> = [
  { id: 'none', label: 'Orig', icon: 'audio' },
  { id: 'studio', label: 'Studio', icon: 'mic' },
  { id: 'warm', label: 'Warm', icon: 'sparkles' },
  { id: 'bass', label: 'Bass', icon: 'gauge' },
  { id: 'echo', label: 'Echo', icon: 'wand' },
  { id: 'radio', label: 'Radio', icon: 'sliders' },
];

const FONT_OPTIONS = FONT_PRESETS.map(preset => ({
  id: preset.fontFamily,
  label: preset.label.split(' ')[0] ?? preset.label,
  sample: preset.id === 'mono' ? '01' : 'Aa',
}));

const COLOR_SWATCHES = [
  '#FFFFFF',
  '#191C1B',
  '#005C55',
  '#D97706',
  '#FDE047',
  '#38BDF8',
  '#F472B6',
  '#22C55E',
];

const TEXT_ANIMS = [
  { id: 'none', label: 'None', thumbPreset: 'none' },
  { id: 'fade', label: 'Fade', thumbPreset: 'Fade In' },
  { id: 'pop', label: 'Pop', thumbPreset: 'Pop' },
  { id: 'slideUp', label: 'Slide', thumbPreset: 'Slide Up' },
  { id: 'typewriter', label: 'Pulse', thumbPreset: 'Pulse' },
] as const;

const OVERLAY_ANIMS = [
  { id: 'none', thumbPreset: 'none' },
  { id: 'Bounce', thumbPreset: 'Pop' },
  { id: 'Pulse', thumbPreset: 'Pulse' },
  { id: 'Float', thumbPreset: 'Float' },
  { id: 'Spin', thumbPreset: 'Gentle Spin' },
  { id: 'Fade In', thumbPreset: 'Fade In' },
] as const;

const POSITION_ANCHORS: ReadonlyArray<{
  label: string;
  anchor: 'tl' | 'tr' | 'center' | 'bl' | 'br';
  pos: Vec2;
}> = [
  { label: 'Top L', anchor: 'tl', pos: { x: -0.25, y: -0.28 } },
  { label: 'Top R', anchor: 'tr', pos: { x: 0.25, y: -0.28 } },
  { label: 'Center', anchor: 'center', pos: { x: 0, y: 0 } },
  { label: 'Bot L', anchor: 'bl', pos: { x: -0.25, y: 0.28 } },
  { label: 'Bot R', anchor: 'br', pos: { x: 0.25, y: 0.28 } },
];

const TRANSITION_CTX_PRESETS = [
  { id: 'none', label: 'Cut' },
  { id: 'fade', label: 'Fade' },
  { id: 'slideLeft', label: 'Slide' },
  { id: 'zoomIn', label: 'Zoom' },
  { id: 'whipBlur', label: 'Whip' },
  { id: 'flashWhite', label: 'Flash' },
  { id: 'cube3d', label: '3D Flip' },
] as const;

const ACTION_TITLES: Partial<Record<ContextActionId, string>> = {
  'audio-trim': 'Trim Audio',
  'audio-volume': 'Audio Volume',
  'audio-fade': 'Fade In & Out',
  'audio-fx': 'Audio Effects',
  'text-font': 'Font Style',
  'text-size': 'Font Size',
  'text-color': 'Text Color',
  'text-align': 'Align & Position',
  'text-spacing': 'Text Spacing',
  'text-style': 'Text Style',
  'text-animate': 'Text Motion',
  'overlay-resize': 'Resize Overlay',
  'overlay-rotate': 'Rotate Overlay',
  'overlay-opacity': 'Opacity',
  'overlay-position': 'Position',
  'overlay-animate': 'Overlay Motion',
  'fx-intensity': 'FX Intensity',
  'fx-duration': 'FX Duration',
  'fx-adjust': 'Color Adjust',
  'transition-preset': 'Scene Transition',
  'transition-duration': 'Transition Duration',
};

const ACTION_SUBTITLES: Partial<Record<ContextActionId, string>> = {
  'audio-trim': 'Shorten or extend the start and end points of this audio layer.',
  'audio-volume': 'Balance output gain from silent up to 150% boost.',
  'audio-fade': 'Smoothly ramp audio in at the start and out at the end.',
  'audio-fx': 'Shape vocal or soundtrack tone with studio acoustics.',
  'text-font': 'Switch typeface personality for the selected title.',
  'text-size': 'Adjust font size from compact captions to bold hero titles.',
  'text-color': 'Pick a high-contrast foreground color.',
  'text-align': 'Align text lines horizontally and snap placement across the canvas.',
  'text-spacing': 'Fine-tune letter tracking and multi-line height with live preview.',
  'text-style': 'Toggle bold, italic, and backdrop pill styling.',
  'text-animate': 'Choose how this text enters the frame.',
  'overlay-resize': 'Adjust scale here or pinch directly on the preview.',
  'overlay-rotate': 'Rotate in 90° steps or use two fingers for 360° control.',
  'overlay-opacity': 'Blend this overlay smoothly into the scene below.',
  'overlay-position': 'Snap to a preset anchor or drag freely on canvas.',
  'overlay-animate': 'Add playful entrance or looping motion.',
  'fx-intensity': 'Dial back or amplify the active visual treatment.',
  'fx-duration': 'Control how long this effect stays visible.',
  'fx-adjust': 'Balance exposure, contrast, warmth, and saturation.',
  'transition-preset': 'Pick how the incoming clip blends across the cut.',
  'transition-duration': 'Set how quickly the scene transition completes.',
};

export const ContextInspectorPanel = React.memo(
  function ContextInspectorPanelImpl({
    action,
    clip,
    onClose,
    onTrimClip,
    onChangeAudioVolume,
    onChangeAudioFade,
    onSelectAudioFx,
    onUpdateTextStyle,
    onChangeScale,
    onRotate90,
    onChangeRotation,
    onChangeOpacity,
    onChangePosition,
    onUpdateAnimation,
    onChangeFxIntensity,
    onChangeColorGrading,
    onApplyTransition,
  }: ContextInspectorPanelProps) {
    if (!action || !clip) {
      return null;
    }

    const title = ACTION_TITLES[action];
    if (!title) {
      return null;
    }

    const activeAudioFx =
      clip.effects
        .find(e => e.type.startsWith('audiofx:'))
        ?.type.replace('audiofx:', '') ?? 'none';

    const activeVisualEffect =
      clip.effects.find(e => e.type.startsWith('effect:')) ??
      clip.effects.find(e => e.type.startsWith('filter:'));
    const activeFxIntensity = activeVisualEffect?.intensity ?? 0.8;

    const textStyle = clip.textStyle;
    const grade = clip.colorGrading ?? {
      exposure: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
    };

    const contextIcon: AppIconName = action.startsWith('audio-')
      ? 'audio'
      : action.startsWith('text-')
        ? 'text'
        : action.startsWith('overlay-')
          ? 'sticker'
          : action.startsWith('transition-')
            ? 'transition'
            : 'sparkles';

    const modalSize: ModalSizePreset =
      action === 'fx-adjust' ||
      action === 'audio-fade' ||
      action === 'audio-trim' ||
      action === 'text-align' ||
      action === 'text-spacing'
        ? 'standard'
        : 'compact';

    return (
      <StudioModal
        visible
        size={modalSize}
        testID={`context-inspector-${action}`}
        closeButtonTestID="context-inspector-close"
        title={title}
        subtitle={ACTION_SUBTITLES[action]}
        badge={clip.displayName}
        icon={contextIcon}
        onDismiss={onClose}>
        <View>
          {/* AUDIO CONTEXT CONTROLS */}
          {action === 'audio-trim' ? (
            <View style={panelStyles.stack}>
              <View style={styles.wavePreviewCard}>
                <AudioWaveformBar
                  seedKey={clip.id}
                  responsive
                  height={24}
                  muted={clip.isMuted}
                />
                <Text style={panelStyles.monoValue}>
                  {formatTimecode(clip.timelineDurationMs)}
                </Text>
              </View>
              <View style={panelStyles.actionRow}>
                <Pressable
                  testID="ctx-audio-trim-start-in"
                  onPress={() => onTrimClip('start', 500)}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <View style={panelStyles.toolTileBadge}>
                    <AppIcon
                      name="stepForward"
                      size={15}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={panelStyles.toolTileLabel}>Start +0.5s</Text>
                </Pressable>
                <Pressable
                  testID="ctx-audio-trim-end-out"
                  onPress={() => onTrimClip('end', -500)}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <View style={panelStyles.toolTileBadge}>
                    <AppIcon
                      name="stepBack"
                      size={15}
                      color={colors.textPrimary}
                    />
                  </View>
                  <Text style={panelStyles.toolTileLabel}>End -0.5s</Text>
                </Pressable>
                <Pressable
                  testID="ctx-audio-trim-end-in"
                  onPress={() => onTrimClip('end', 500)}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <View style={panelStyles.toolTileBadge}>
                    <AppIcon name="plus" size={15} color={colors.primary} />
                  </View>
                  <Text style={panelStyles.toolTileLabel}>End +0.5s</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {action === 'audio-volume' ? (
            <StudioSlider
              testID="ctx-audio-volume-slider"
              label="Track Volume"
              icon="volume"
              value={clip.isMuted ? 0 : clip.volume}
              min={MIN_TRACK_VOLUME}
              max={MAX_TRACK_VOLUME}
              step={TRACK_VOLUME_STEP}
              formatValue={v => `${Math.round(v * 100)}%`}
              presets={[
                { label: '0%', value: MIN_TRACK_VOLUME },
                { label: '50%', value: 0.5 },
                { label: '100%', value: 1 },
                { label: '150%', value: MAX_TRACK_VOLUME },
              ]}
              onChange={onChangeAudioVolume}
            />
          ) : null}

          {action === 'audio-fade' ? (
            <View style={panelStyles.stack}>
              <StudioSlider
                testID="ctx-audio-fadein-slider"
                label="Fade In"
                icon="volume"
                value={clip.fadeInMs / 1000}
                min={0}
                max={3}
                step={0.25}
                formatValue={v => `${v.toFixed(2).replace(/\.00$/, '.0')}s`}
                onChange={sec =>
                  onChangeAudioFade(Math.round(sec * 1000), clip.fadeOutMs)
                }
              />
              <StudioSlider
                testID="ctx-audio-fadeout-slider"
                label="Fade Out"
                icon="volumeMute"
                value={clip.fadeOutMs / 1000}
                min={0}
                max={3}
                step={0.25}
                formatValue={v => `${v.toFixed(2).replace(/\.00$/, '.0')}s`}
                onChange={sec =>
                  onChangeAudioFade(clip.fadeInMs, Math.round(sec * 1000))
                }
              />
            </View>
          ) : null}

          {action === 'audio-fx' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {AUDIO_FX_PRESETS.map(fx => {
                const active = activeAudioFx === fx.id;
                return (
                  <Pressable
                    key={fx.id}
                    testID={`ctx-audio-fx-${fx.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectAudioFx(fx.id);
                    }}
                    style={[
                      panelStyles.toolTile,
                      active && panelStyles.toolTileActive,
                    ]}>
                    <View
                      style={[
                        panelStyles.toolTileBadge,
                        active && panelStyles.toolTileBadgeActive,
                      ]}>
                      <AppIcon
                        name={fx.icon}
                        size={15}
                        color={
                          active
                            ? colors.onSecondaryContainer
                            : colors.textPrimary
                        }
                      />
                    </View>
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {fx.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* TEXT & CAPTIONS CONTEXT CONTROLS */}
          {action === 'text-font' && textStyle ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {FONT_OPTIONS.map(font => {
                const active = textStyle.fontFamily === font.id;
                return (
                  <Pressable
                    key={font.id}
                    testID={`ctx-text-font-${font.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateTextStyle({ fontFamily: font.id });
                    }}
                    style={[
                      panelStyles.toolTile,
                      active && panelStyles.toolTileActive,
                    ]}>
                    <View
                      style={[
                        panelStyles.toolTileBadge,
                        active && panelStyles.toolTileBadgeActive,
                      ]}>
                      <Text
                        style={[
                          styles.fontSample,
                          { fontFamily: font.id },
                          active && styles.fontSampleActive,
                        ]}>
                        {font.sample}
                      </Text>
                    </View>
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {font.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {action === 'text-size' && textStyle ? (
            <View style={panelStyles.stack}>
              <StudioSlider
                testID="ctx-text-size-slider"
                label="Font Size"
                icon="text"
                value={textStyle.fontSize}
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
                onChange={fontSize =>
                  onUpdateTextStyle({ fontSize: Math.round(fontSize) })
                }
              />
              <View style={panelStyles.actionRow}>
                <Pressable
                  testID="ctx-text-size-decrease"
                  onPress={() => {
                    triggerHapticSelection();
                    onUpdateTextStyle({
                      fontSize: Math.max(10, Math.round(textStyle.fontSize - 2)),
                    });
                  }}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <AppIcon name="minus" size={14} color={colors.textPrimary} />
                  <Text style={panelStyles.toolTileLabel}>Smaller (-2)</Text>
                </Pressable>
                <Pressable
                  testID="ctx-text-size-reset"
                  onPress={() => {
                    triggerHapticSelection();
                    onUpdateTextStyle({ fontSize: 24 });
                  }}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <Text style={panelStyles.monoValue}>
                    {Math.round(textStyle.fontSize)} pt
                  </Text>
                  <Text style={panelStyles.toolTileLabel}>Reset 24</Text>
                </Pressable>
                <Pressable
                  testID="ctx-text-size-increase"
                  onPress={() => {
                    triggerHapticSelection();
                    onUpdateTextStyle({
                      fontSize: Math.min(72, Math.round(textStyle.fontSize + 2)),
                    });
                  }}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <AppIcon name="plus" size={14} color={colors.primary} />
                  <Text style={panelStyles.toolTileLabel}>Larger (+2)</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {action === 'text-color' && textStyle ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {COLOR_SWATCHES.map(hex => {
                const active = textStyle.color === hex;
                return (
                  <Pressable
                    key={hex}
                    testID={`ctx-text-color-${hex}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateTextStyle({ color: hex });
                    }}
                    style={[
                      panelStyles.colorSwatch,
                      styles.swatchCenter,
                      { backgroundColor: hex },
                      active && panelStyles.colorSwatchActive,
                    ]}>
                    {active ? (
                      <AppIcon
                        name="check"
                        size={12}
                        color={
                          hex === '#FFFFFF' || hex === '#FDE047'
                            ? '#191C1B'
                            : '#FFFFFF'
                        }
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {action === 'text-align' && textStyle ? (
            <View style={panelStyles.stack}>
              <Text style={panelStyles.sectionEyebrow}>TEXT ALIGNMENT</Text>
              <View style={panelStyles.actionRow}>
                {(['left', 'center', 'right'] as const).map(align => {
                  const active = textStyle.alignment === align;
                  return (
                    <Pressable
                      key={align}
                      testID={`ctx-text-align-${align}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onUpdateTextStyle({ alignment: align });
                      }}
                      style={[
                        panelStyles.toolTile,
                        styles.flexTile,
                        active && panelStyles.toolTileActive,
                      ]}>
                      <SvgAlignThumb align={align} active={active} />
                      <Text
                        style={[
                          panelStyles.toolTileLabel,
                          active && panelStyles.toolTileLabelActive,
                        ]}>
                        {align.charAt(0).toUpperCase() + align.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={panelStyles.sectionEyebrow}>HORIZONTAL POSITION</Text>
              <View style={panelStyles.actionRow}>
                {(
                  [
                    { id: 'left', label: 'Left', x: CANVAS_ALIGN_X.left },
                    { id: 'center', label: 'Center', x: CANVAS_ALIGN_X.center },
                    { id: 'right', label: 'Right', x: CANVAS_ALIGN_X.right },
                  ] as const
                ).map(item => {
                  const active =
                    Math.abs(clip.transform.position.x - item.x) < 0.04;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`ctx-text-pos-h-${item.id}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onChangePosition({ x: item.x });
                      }}
                      style={[
                        panelStyles.toolTile,
                        styles.flexTile,
                        active && panelStyles.toolTileActive,
                      ]}>
                      <Text
                        style={[
                          panelStyles.toolTileLabel,
                          active && panelStyles.toolTileLabelActive,
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={panelStyles.sectionEyebrow}>VERTICAL POSITION</Text>
              <View style={panelStyles.actionRow}>
                {(
                  [
                    { id: 'top', label: 'Top', y: CANVAS_ALIGN_Y.top },
                    { id: 'middle', label: 'Middle', y: CANVAS_ALIGN_Y.middle },
                    { id: 'bottom', label: 'Bottom', y: CANVAS_ALIGN_Y.bottom },
                  ] as const
                ).map(item => {
                  const active =
                    Math.abs(clip.transform.position.y - item.y) < 0.04;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`ctx-text-pos-v-${item.id}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onChangePosition({ y: item.y });
                      }}
                      style={[
                        panelStyles.toolTile,
                        styles.flexTile,
                        active && panelStyles.toolTileActive,
                      ]}>
                      <Text
                        style={[
                          panelStyles.toolTileLabel,
                          active && panelStyles.toolTileLabelActive,
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {onChangeRotation ? (
                <StudioSlider
                  testID="ctx-text-rotation-slider"
                  label="Rotation"
                  icon="rotate"
                  value={normalizeSignedAngle(clip.transform.rotationDeg)}
                  min={-180}
                  max={180}
                  step={1}
                  formatValue={v => `${Math.round(v)}°`}
                  presets={[
                    { label: '-15°', value: -15 },
                    { label: '0°', value: 0 },
                    { label: '15°', value: 15 },
                    { label: '90°', value: 90 },
                  ]}
                  onChange={deg => onChangeRotation(Math.round(deg))}
                />
              ) : null}
            </View>
          ) : null}

          {action === 'text-spacing' && textStyle ? (
            <View style={panelStyles.stack}>
              <StudioSlider
                testID="ctx-text-letter-spacing-slider"
                label="Letter Spacing"
                icon="text"
                value={textStyle.letterSpacing ?? 0}
                min={-2}
                max={10}
                step={0.5}
                formatValue={v =>
                  `${v > 0 ? '+' : ''}${v.toFixed(1).replace(/\.0$/, '')}`
                }
                presets={[
                  { label: 'Tight', value: -1 },
                  { label: 'Normal', value: 0 },
                  { label: 'Wide', value: 3 },
                  { label: 'Cinema', value: 6 },
                ]}
                onChange={letterSpacing =>
                  onUpdateTextStyle({
                    letterSpacing: Number(letterSpacing.toFixed(1)),
                  })
                }
              />

              <StudioSlider
                testID="ctx-text-line-height-slider"
                label="Line Height"
                icon="list"
                value={
                  textStyle.lineHeightMultiplier ??
                  DEFAULT_LINE_HEIGHT_MULTIPLIER
                }
                min={0.9}
                max={2.0}
                step={0.05}
                formatValue={v => `${v.toFixed(2)}×`}
                presets={[
                  { label: 'Tight', value: 1.0 },
                  { label: 'Default', value: DEFAULT_LINE_HEIGHT_MULTIPLIER },
                  { label: 'Airy', value: 1.5 },
                  { label: 'Tall', value: 1.8 },
                ]}
                onChange={lineHeightMultiplier =>
                  onUpdateTextStyle({
                    lineHeightMultiplier: Number(
                      lineHeightMultiplier.toFixed(2),
                    ),
                  })
                }
              />
            </View>
          ) : null}

          {action === 'text-style' && textStyle ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              <Pressable
                testID="ctx-text-bold"
                onPress={() =>
                  onUpdateTextStyle({ isBold: !(textStyle.isBold ?? true) })
                }
                style={[
                  panelStyles.toolTile,
                  textStyle.isBold !== false && panelStyles.toolTileActive,
                ]}>
                <View
                  style={[
                    panelStyles.toolTileBadge,
                    textStyle.isBold !== false &&
                      panelStyles.toolTileBadgeActive,
                  ]}>
                  <Text style={styles.boldGlyph}>B</Text>
                </View>
                <Text style={panelStyles.toolTileLabel}>Bold</Text>
              </Pressable>

              <Pressable
                testID="ctx-text-italic"
                onPress={() =>
                  onUpdateTextStyle({ isItalic: !textStyle.isItalic })
                }
                style={[
                  panelStyles.toolTile,
                  textStyle.isItalic && panelStyles.toolTileActive,
                ]}>
                <View
                  style={[
                    panelStyles.toolTileBadge,
                    textStyle.isItalic && panelStyles.toolTileBadgeActive,
                  ]}>
                  <Text style={styles.italicGlyph}>I</Text>
                </View>
                <Text style={panelStyles.toolTileLabel}>Italic</Text>
              </Pressable>

              <Pressable
                testID="ctx-text-bg"
                onPress={() =>
                  onUpdateTextStyle({
                    backgroundColor: textStyle.backgroundColor
                      ? undefined
                      : 'rgba(25, 28, 27, 0.85)',
                  })
                }
                style={[
                  panelStyles.toolTile,
                  Boolean(textStyle.backgroundColor) &&
                    panelStyles.toolTileActive,
                ]}>
                <View style={styles.bgGlyphBox}>
                  <Text style={styles.bgGlyphText}>Aa</Text>
                </View>
                <Text style={panelStyles.toolTileLabel}>Box</Text>
              </Pressable>

              <Pressable
                testID="ctx-text-outline"
                onPress={() =>
                  onUpdateTextStyle({
                    strokeWidth: (textStyle.strokeWidth ?? 0) > 0 ? 0 : 2,
                    strokeColor: '#191C1B',
                  })
                }
                style={[
                  panelStyles.toolTile,
                  (textStyle.strokeWidth ?? 0) > 0 &&
                    panelStyles.toolTileActive,
                ]}>
                <View style={styles.outlineGlyphBox}>
                  <Text style={styles.outlineGlyphText}>Aa</Text>
                </View>
                <Text style={panelStyles.toolTileLabel}>Stroke</Text>
              </Pressable>
            </ScrollView>
          ) : null}

          {action === 'text-animate' && textStyle ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {TEXT_ANIMS.map(anim => {
                const active = (textStyle.animation ?? 'none') === anim.id;
                return (
                  <Pressable
                    key={anim.id}
                    testID={`ctx-text-anim-${anim.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateTextStyle({ animation: anim.id });
                    }}
                    style={[
                      styles.miniAnimCard,
                      active && styles.miniAnimCardActive,
                    ]}>
                    <MiniAnimationThumb
                      kind={anim.id === 'typewriter' ? 'loop' : 'entrance'}
                      preset={anim.thumbPreset}
                      active={active}
                    />
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {anim.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* STICKERS & OVERLAYS CONTEXT CONTROLS */}
          {action === 'overlay-resize' ? (
            <StudioSlider
              testID="ctx-overlay-scale-slider"
              label="Overlay Scale"
              icon="fullscreen"
              value={clip.transform.scale}
              min={0.25}
              max={2}
              step={0.05}
              formatValue={v => `${Math.round(v * 100)}%`}
              presets={[
                { label: '40%', value: 0.4 },
                { label: '75%', value: 0.75 },
                { label: '100%', value: 1 },
                { label: '150%', value: 1.5 },
              ]}
              onChange={onChangeScale}
            />
          ) : null}

          {action === 'overlay-rotate' ? (
            <View style={panelStyles.actionRow}>
              <Pressable
                testID="ctx-overlay-rotate-90"
                onPress={() => {
                  triggerHapticImpact();
                  onRotate90();
                }}
                style={[panelStyles.actionChip, panelStyles.actionChipPrimary]}>
                <AppIcon name="rotate" size={14} color={colors.onPrimary} />
                <Text style={panelStyles.actionChipTextOnPrimary}>
                  Rotate +90° ({clip.transform.rotationDeg}°)
                </Text>
              </Pressable>
            </View>
          ) : null}

          {action === 'overlay-opacity' ? (
            <StudioSlider
              testID="ctx-overlay-opacity-slider"
              label="Opacity"
              icon="eye"
              value={clip.opacity}
              min={0}
              max={1}
              step={0.05}
              formatValue={v => `${Math.round(v * 100)}%`}
              presets={[
                { label: '25%', value: 0.25 },
                { label: '50%', value: 0.5 },
                { label: '75%', value: 0.75 },
                { label: '100%', value: 1 },
              ]}
              onChange={onChangeOpacity}
            />
          ) : null}

          {action === 'overlay-position' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {POSITION_ANCHORS.map(item => {
                const active =
                  Math.abs(clip.transform.position.x - item.pos.x) < 0.05 &&
                  Math.abs(clip.transform.position.y - item.pos.y) < 0.05;
                return (
                  <Pressable
                    key={item.label}
                    testID={`ctx-overlay-pos-${item.label}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onChangePosition(item.pos);
                    }}
                    style={[
                      panelStyles.toolTile,
                      active && panelStyles.toolTileActive,
                    ]}>
                    <SvgPipPositionThumb
                      anchor={item.anchor}
                      active={active}
                    />
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {action === 'overlay-animate' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {OVERLAY_ANIMS.map(anim => {
                const active = (clip.animation?.loop ?? 'none') === anim.id;
                return (
                  <Pressable
                    key={anim.id}
                    testID={`ctx-overlay-anim-${anim.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateAnimation({ loop: anim.id });
                    }}
                    style={[
                      styles.miniAnimCard,
                      active && styles.miniAnimCardActive,
                    ]}>
                    <MiniAnimationThumb
                      kind="loop"
                      preset={anim.thumbPreset}
                      active={active}
                    />
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {anim.id === 'none' ? 'None' : anim.id}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* EFFECTS & FILTERS CONTEXT CONTROLS */}
          {action === 'fx-intensity' ? (
            <StudioSlider
              testID="ctx-fx-intensity-slider"
              label="FX Intensity"
              icon="sparkles"
              value={activeFxIntensity}
              min={0}
              max={1}
              step={0.05}
              formatValue={v => `${Math.round(v * 100)}%`}
              presets={[
                { label: '25%', value: 0.25 },
                { label: '50%', value: 0.5 },
                { label: '80%', value: 0.8 },
                { label: '100%', value: 1 },
              ]}
              onChange={onChangeFxIntensity}
            />
          ) : null}

          {action === 'fx-duration' ? (
            <View style={panelStyles.stack}>
              <View style={panelStyles.sectionHeader}>
                <Text style={panelStyles.helperText}>Effect Span</Text>
                <Text style={panelStyles.monoValue}>
                  {formatTimecode(clip.timelineDurationMs)}
                </Text>
              </View>
              <View style={panelStyles.actionRow}>
                <Pressable
                  testID="ctx-fx-dur-minus"
                  onPress={() => onTrimClip('end', -500)}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <View style={panelStyles.toolTileBadge}>
                    <AppIcon
                      name="stepBack"
                      size={15}
                      color={colors.textPrimary}
                    />
                  </View>
                  <Text style={panelStyles.toolTileLabel}>-0.5s</Text>
                </Pressable>
                <Pressable
                  testID="ctx-fx-dur-plus"
                  onPress={() => onTrimClip('end', 500)}
                  style={[panelStyles.toolTile, styles.flexTile]}>
                  <View style={panelStyles.toolTileBadge}>
                    <AppIcon
                      name="stepForward"
                      size={15}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={panelStyles.toolTileLabel}>+0.5s</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {action === 'fx-adjust' ? (
            <View style={panelStyles.stack}>
              <StudioSlider
                testID="ctx-fx-exposure"
                label="Exposure"
                icon="sparkles"
                value={grade.exposure}
                min={-1}
                max={1}
                step={0.05}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={exposure => onChangeColorGrading({ exposure })}
              />
              <StudioSlider
                testID="ctx-fx-contrast"
                label="Contrast"
                icon="compare"
                value={grade.contrast}
                min={-1}
                max={1}
                step={0.05}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={contrast => onChangeColorGrading({ contrast })}
              />
              <StudioSlider
                testID="ctx-fx-warmth"
                label="Warmth"
                icon="palette"
                value={grade.warmth}
                min={-1}
                max={1}
                step={0.05}
                formatValue={v => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}`}
                onChange={warmth => onChangeColorGrading({ warmth })}
              />
            </View>
          ) : null}

          {/* TRANSITION SEAM CONTEXT CONTROLS */}
          {action === 'transition-preset' && onApplyTransition ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {TRANSITION_CTX_PRESETS.map(item => {
                const activeType = clip.transitionIn?.type ?? 'none';
                const currentDur = clip.transitionIn?.durationMs ?? 700;
                const active = activeType === item.id;
                return (
                  <Pressable
                    key={item.id}
                    testID={`ctx-transition-${item.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onApplyTransition(item.id, currentDur);
                    }}
                    style={[
                      styles.miniAnimCard,
                      active && styles.miniAnimCardActive,
                    ]}>
                    <MiniTransitionThumb type={item.id} active={active} />
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {action === 'transition-duration' && onApplyTransition ? (
            <StudioSlider
              testID="ctx-transition-duration-slider"
              label="Transition Duration"
              icon="transition"
              value={(clip.transitionIn?.durationMs ?? 700) / 1000}
              min={0.2}
              max={2.0}
              step={0.1}
              disabled={!clip.transitionIn}
              formatValue={v => `${v.toFixed(1)}s`}
              presets={[
                { label: '0.3s', value: 0.3 },
                { label: '0.7s', value: 0.7 },
                { label: '1.2s', value: 1.2 },
                { label: '1.8s', value: 1.8 },
              ]}
              onChange={sec =>
                onApplyTransition(
                  clip.transitionIn?.type ?? 'fade',
                  Math.round(sec * 1000),
                )
              }
            />
          ) : null}
        </View>
      </StudioModal>
    );
  },
);

const styles = StyleSheet.create({
  flexTile: {
    flex: 1,
  },
  wavePreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    overflow: 'hidden',
  },
  fontSample: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fontSampleActive: {
    color: colors.onSecondaryContainer,
  },
  swatchCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  boldGlyph: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  italicGlyph: {
    fontSize: 15,
    fontStyle: 'italic',
    fontWeight: '700',
    color: colors.textPrimary,
  },
  bgGlyphBox: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: '#191C1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgGlyphText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  outlineGlyphBox: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineGlyphText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  miniAnimCard: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  miniAnimCardActive: {
    borderColor: colors.ochre,
    backgroundColor: colors.cardBackground,
  },
});
