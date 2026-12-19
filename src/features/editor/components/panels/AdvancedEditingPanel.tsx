import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, AppIconName, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import {
  ClipChromaKey,
  ClipMask,
  MaskShape,
  TimelineClip,
  TimelineTrack,
  TrackType,
  Vec2,
} from '../../../../types';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { panelStyles } from './panelStyles';
import { SvgMaskThumb, SvgPipPositionThumb } from './VisualThumbnails';

interface AdvancedEditingPanelProps {
  selectedClip: TimelineClip | null;
  tracks: TimelineTrack[];
  onUpdateMask: (mask: ClipMask) => void;
  onUpdateChromaKey: (chromaKey: ClipChromaKey) => void;
  onUpdateOpacity: (opacity: number) => void;
  onAddPipOverlay: () => void;
  onSetPipPosition: (pos: Vec2) => void;
  onSetPipScale: (scale: number) => void;
  onSelectClip: (clipId: string) => void;
  onToggleTrackVisibility: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
}

type AdvTab = 'mask' | 'chroma' | 'pip' | 'layers' | 'opacity';

const MASK_SHAPES: ReadonlyArray<{ id: MaskShape; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Round' },
  { id: 'rectangle', label: 'Frame' },
  { id: 'split', label: 'Split' },
  { id: 'filmstrip', label: 'Cinema' },
];

const CHROMA_SWATCHES = ['#00D166', '#2563EB', '#0F766E', '#D97706', '#FFFFFF'];

const PIP_CORNERS: ReadonlyArray<{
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

const TRACK_ICON_MAP: Record<TrackType, AppIconName> = {
  video: 'film',
  audio: 'audio',
  text: 'text',
  overlay: 'sticker',
};

export const AdvancedEditingPanel = React.memo(
  function AdvancedEditingPanelImpl({
    selectedClip,
    tracks,
    onUpdateMask,
    onUpdateChromaKey,
    onUpdateOpacity,
    onAddPipOverlay,
    onSetPipPosition,
    onSetPipScale,
    onSelectClip,
    onToggleTrackVisibility,
    onToggleTrackLock,
  }: AdvancedEditingPanelProps) {
    const [tab, setTab] = useState<AdvTab>('mask');
    const hasClip = Boolean(selectedClip);

    const mask: ClipMask = selectedClip?.mask ?? {
      shape: 'none',
      size: 0.85,
      feather: 0.15,
    };
    const chroma: ClipChromaKey = selectedClip?.chromaKey ?? {
      enabled: false,
      keyColor: '#00D166',
      sensitivity: 0.45,
      spillSuppression: 0.3,
    };
    const opacity = selectedClip?.opacity ?? 1;
    const clipPos = selectedClip?.transform.position ?? { x: 0, y: 0 };

    return (
      <View style={panelStyles.stack}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScroll}>
          {(
            [
              { id: 'mask', label: 'Mask', icon: 'mask' },
              { id: 'chroma', label: 'Chroma', icon: 'wand' },
              { id: 'pip', label: 'PiP', icon: 'pip' },
              { id: 'layers', label: 'Layers', icon: 'layers' },
              { id: 'opacity', label: 'Opacity', icon: 'eye' },
            ] as const
          ).map(item => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                testID={`advanced-tab-${item.id}`}
                onPress={() => {
                  triggerHapticSelection();
                  setTab(item.id);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}>
                <AppIcon
                  name={item.icon}
                  size={12}
                  color={
                    active ? colors.onSecondaryContainer : colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.tabPillText,
                    active && styles.tabPillTextActive,
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tab === 'mask' ? (
          <View style={panelStyles.stack}>
            {/* Graphical SVG Mask Shape Cards */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {MASK_SHAPES.map(item => {
                const active = mask.shape === item.id;
                return (
                  <Pressable
                    key={item.id}
                    testID={`mask-shape-${item.id}`}
                    disabled={!hasClip}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateMask({ ...mask, shape: item.id });
                    }}
                    style={[
                      panelStyles.toolTile,
                      active && panelStyles.toolTileActive,
                      !hasClip && panelStyles.toolTileDisabled,
                    ]}>
                    <View style={styles.svgStage}>
                      <SvgMaskThumb shape={item.id} active={active} />
                    </View>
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

            <StudioSlider
              testID="mask-size-slider"
              label="Mask Scale"
              icon="mask"
              value={mask.size}
              min={0.35}
              max={1}
              step={0.05}
              disabled={!hasClip || mask.shape === 'none'}
              formatValue={v => `${Math.round(v * 100)}%`}
              onChange={size => onUpdateMask({ ...mask, size })}
            />
          </View>
        ) : null}

        {tab === 'chroma' ? (
          <View style={panelStyles.sectionCard}>
            <View style={panelStyles.sectionHeader}>
              <View style={panelStyles.sectionTitleRow}>
                <AppIcon name="wand" size={14} color={colors.primary} />
                <Text style={panelStyles.sectionTitle}>Chroma Key</Text>
              </View>
              <Pressable
                testID="chroma-enable-toggle"
                disabled={!hasClip}
                onPress={() => {
                  triggerHapticImpact();
                  onUpdateChromaKey({ ...chroma, enabled: !chroma.enabled });
                }}
                style={[
                  panelStyles.actionChip,
                  chroma.enabled && panelStyles.actionChipActive,
                  !hasClip && panelStyles.actionChipDisabled,
                ]}>
                <Text
                  style={[
                    panelStyles.actionChipText,
                    chroma.enabled && panelStyles.actionChipTextActive,
                  ]}>
                  {chroma.enabled ? 'Key ON' : 'Enable'}
                </Text>
              </Pressable>
            </View>

            <View style={panelStyles.swatchRow}>
              {CHROMA_SWATCHES.map(hex => {
                const active = chroma.keyColor === hex;
                return (
                  <Pressable
                    key={hex}
                    testID={`chroma-color-${hex}`}
                    disabled={!hasClip}
                    onPress={() => {
                      triggerHapticSelection();
                      onUpdateChromaKey({
                        ...chroma,
                        enabled: true,
                        keyColor: hex,
                      });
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
                        color={hex === '#FFFFFF' ? '#191C1B' : '#FFFFFF'}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <StudioSlider
              testID="chroma-sensitivity-slider"
              label="Sensitivity"
              icon="sliders"
              value={chroma.sensitivity}
              min={0}
              max={1}
              step={0.05}
              disabled={!hasClip || !chroma.enabled}
              formatValue={v => `${Math.round(v * 100)}%`}
              onChange={sensitivity =>
                onUpdateChromaKey({ ...chroma, sensitivity })
              }
            />
          </View>
        ) : null}

        {tab === 'pip' ? (
          <View style={panelStyles.sectionCard}>
            <View style={panelStyles.sectionHeader}>
              <View style={panelStyles.sectionTitleRow}>
                <AppIcon name="pip" size={14} color={colors.primary} />
                <Text style={panelStyles.sectionTitle}>Picture-in-Picture</Text>
              </View>
              <Pressable
                testID="pip-add-overlay"
                onPress={() => {
                  triggerHapticImpact();
                  onAddPipOverlay();
                }}
                style={[panelStyles.actionChip, panelStyles.actionChipPrimary]}>
                <AppIcon name="plus" size={13} color={colors.onPrimary} />
                <Text style={panelStyles.actionChipTextOnPrimary}>Add PiP</Text>
              </Pressable>
            </View>

            {/* Graphical SVG PiP Corner Anchor Diagrams */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {PIP_CORNERS.map(corner => {
                const active =
                  Math.abs(clipPos.x - corner.pos.x) < 0.05 &&
                  Math.abs(clipPos.y - corner.pos.y) < 0.05;
                return (
                  <Pressable
                    key={corner.label}
                    testID={`pip-corner-${corner.label}`}
                    disabled={!hasClip}
                    onPress={() => {
                      triggerHapticSelection();
                      onSetPipPosition(corner.pos);
                    }}
                    style={[
                      panelStyles.toolTile,
                      active && panelStyles.toolTileActive,
                      !hasClip && panelStyles.toolTileDisabled,
                    ]}>
                    <SvgPipPositionThumb
                      anchor={corner.anchor}
                      active={active}
                    />
                    <Text
                      style={[
                        panelStyles.toolTileLabel,
                        active && panelStyles.toolTileLabelActive,
                      ]}>
                      {corner.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <StudioSlider
              testID="pip-scale-slider"
              label="Layer Scale"
              icon="fullscreen"
              value={selectedClip?.transform.scale ?? 0.45}
              min={0.25}
              max={1.2}
              step={0.05}
              disabled={!hasClip}
              formatValue={v => `${Math.round(v * 100)}%`}
              onChange={onSetPipScale}
            />
          </View>
        ) : null}

        {tab === 'layers' ? (
          <View style={styles.layerList}>
            {tracks.map(track => (
              <View key={track.id} style={styles.layerRow}>
                <View
                  style={[
                    styles.layerTypeBadge,
                    track.type === 'audio' && styles.layerTypeBadgeAudio,
                    track.type === 'video' && styles.layerTypeBadgeVideo,
                  ]}>
                  <AppIcon
                    name={TRACK_ICON_MAP[track.type]}
                    size={14}
                    color={
                      track.type === 'audio'
                        ? colors.ochre
                        : track.type === 'video'
                          ? colors.primary
                          : colors.textPrimary
                    }
                  />
                </View>

                <Pressable
                  testID={`layer-select-${track.id}`}
                  onPress={() => {
                    const first = track.clips[0];
                    if (first) {
                      triggerHapticSelection();
                      onSelectClip(first.id);
                    }
                  }}
                  style={styles.layerMeta}>
                  <Text numberOfLines={1} style={styles.layerTitle}>
                    {track.name}
                  </Text>
                  <Text style={styles.layerSub}>
                    {track.clips.length}{' '}
                    {track.clips.length === 1 ? 'clip' : 'clips'}
                  </Text>
                </Pressable>

                <Pressable
                  testID={`layer-vis-${track.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onToggleTrackVisibility(track.id);
                  }}
                  style={[
                    styles.layerIconBtn,
                    track.isHidden && styles.layerIconBtnMuted,
                  ]}>
                  <AppIcon
                    name={track.isHidden ? 'eyeOff' : 'eye'}
                    size={14}
                    color={track.isHidden ? colors.danger : colors.primary}
                  />
                </Pressable>

                <Pressable
                  testID={`layer-lock-${track.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onToggleTrackLock(track.id);
                  }}
                  style={[
                    styles.layerIconBtn,
                    track.isLocked && styles.layerIconBtnLocked,
                  ]}>
                  <AppIcon
                    name={track.isLocked ? 'lock' : 'unlock'}
                    size={14}
                    color={
                      track.isLocked ? colors.ochre : colors.textSecondary
                    }
                  />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {tab === 'opacity' ? (
          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="advanced-opacity-slider"
              label="Clip Opacity"
              icon="eye"
              value={opacity}
              min={0}
              max={1}
              step={0.05}
              disabled={!hasClip}
              formatValue={v => `${Math.round(v * 100)}%`}
              presets={[
                { label: '25%', value: 0.25 },
                { label: '50%', value: 0.5 },
                { label: '75%', value: 0.75 },
                { label: '100%', value: 1 },
              ]}
              onChange={onUpdateOpacity}
            />
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  tabScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  tabPill: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabPillActive: {
    backgroundColor: colors.secondaryContainer,
  },
  tabPillText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabPillTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  svgStage: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerList: {
    gap: 6,
  },
  layerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  layerTypeBadge: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerTypeBadgeVideo: {
    backgroundColor: colors.secondaryContainer,
  },
  layerTypeBadgeAudio: {
    backgroundColor: colors.ochreSoft,
  },
  layerMeta: {
    flex: 1,
    minWidth: 0,
  },
  layerTitle: {
    ...typography.bodyMedium,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  layerSub: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  layerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerIconBtnMuted: {
    backgroundColor: colors.dangerSoft,
  },
  layerIconBtnLocked: {
    backgroundColor: colors.ochreSoft,
  },
});
