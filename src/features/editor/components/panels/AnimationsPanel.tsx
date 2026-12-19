import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioSlider } from '../../../../components';
import { useEditorUiStore } from '../../../../store/useEditorUiStore';
import { colors, radii, typography } from '../../../../theme';
import {
  ClipAnimation,
  Keyframe,
  KeyframeProperty,
  TimelineClip,
} from '../../../../types';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { panelStyles } from './panelStyles';
import { MiniAnimationThumb } from './VisualThumbnails';

interface AnimationsPanelProps {
  selectedClip: TimelineClip | null;
  playheadMs?: number;
  onUpdateAnimation: (patch: Partial<ClipAnimation>) => void;
  onAddKeyframe: (
    property: KeyframeProperty,
    value: number,
    easing?: Keyframe['easing'],
  ) => void;
  onRemoveKeyframe: (keyframeId: string) => void;
}

type AnimTab = 'entrance' | 'exit' | 'loop' | 'keyframes';

const ENTRANCE_PRESETS = ['none', 'Fade In', 'Slide Up', 'Zoom In', 'Pop'];
const EXIT_PRESETS = ['none', 'Fade Out', 'Slide Down', 'Zoom Out', 'Shrink'];
const LOOP_PRESETS = ['none', 'Pulse', 'Float', 'Gentle Spin', 'Sway'];

const KEYFRAME_PROPS: ReadonlyArray<{
  prop: KeyframeProperty;
  label: string;
  icon: 'fullscreen' | 'eye' | 'rotate' | 'sliders';
}> = [
  { prop: 'scale', label: 'Scale', icon: 'fullscreen' },
  { prop: 'opacity', label: 'Opacity', icon: 'eye' },
  { prop: 'rotationDeg', label: 'Rotate', icon: 'rotate' },
  { prop: 'positionX', label: 'Pos X', icon: 'sliders' },
  { prop: 'positionY', label: 'Pos Y', icon: 'sliders' },
];

const EASING_PRESETS: ReadonlyArray<{
  id: Keyframe['easing'];
  label: string;
}> = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Smooth' },
];

export const AnimationsPanel = React.memo(function AnimationsPanelImpl({
  selectedClip,
  playheadMs: playheadMsProp,
  onUpdateAnimation,
  onAddKeyframe,
  onRemoveKeyframe,
}: AnimationsPanelProps) {
  const [tab, setTab] = useState<AnimTab>('entrance');
  const [kfProp, setKfProp] = useState<KeyframeProperty>('scale');
  const [kfEasing, setKfEasing] = useState<Keyframe['easing']>('easeInOut');
  const livePlayheadMs = useEditorUiStore(state =>
    tab === 'keyframes' ? state.playheadMs : 0,
  );
  const playheadMs = tab === 'keyframes' ? livePlayheadMs : (playheadMsProp ?? 0);
  const hasClip = Boolean(selectedClip);

  const anim = selectedClip?.animation ?? {
    entrance: 'none',
    exit: 'none',
    loop: 'none',
    durationMs: 600,
  };

  const getCurrentPropValue = (prop: KeyframeProperty): number => {
    if (!selectedClip) {
      return 1;
    }
    switch (prop) {
      case 'scale':
        return selectedClip.transform.scale;
      case 'opacity':
        return selectedClip.opacity;
      case 'rotationDeg':
        return selectedClip.transform.rotationDeg;
      case 'positionX':
        return selectedClip.transform.position.x;
      case 'positionY':
        return selectedClip.transform.position.y;
      case 'volume':
      default:
        return selectedClip.volume;
    }
  };

  const clipDurMs = Math.max(1, selectedClip?.timelineDurationMs ?? 1);
  const localTimeMs = selectedClip
    ? Math.max(
        0,
        Math.min(
          selectedClip.timelineDurationMs,
          playheadMs - selectedClip.timelineStartMs,
        ),
      )
    : 0;
  const playheadRatio = Math.min(1, Math.max(0, localTimeMs / clipDurMs));

  return (
    <View style={panelStyles.stack}>
      <View style={panelStyles.subTabRow}>
        {(
          [
            { id: 'entrance', label: 'In', icon: 'stepForward' },
            { id: 'exit', label: 'Out', icon: 'stepBack' },
            { id: 'loop', label: 'Loop', icon: 'sparkles' },
            { id: 'keyframes', label: 'Keys', icon: 'keyframe' },
          ] as const
        ).map(item => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              testID={`anim-tab-${item.id}`}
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

      {tab === 'entrance' || tab === 'exit' || tab === 'loop' ? (
        <View style={panelStyles.stack}>
          {/* Miniature live animated motion cards */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
            {(tab === 'entrance'
              ? ENTRANCE_PRESETS
              : tab === 'exit'
                ? EXIT_PRESETS
                : LOOP_PRESETS
            ).map(preset => {
              const current =
                tab === 'entrance'
                  ? anim.entrance ?? 'none'
                  : tab === 'exit'
                    ? anim.exit ?? 'none'
                    : anim.loop ?? 'none';
              const active = current === preset;
              return (
                <Pressable
                  key={preset}
                  testID={`anim-${tab}-${preset}`}
                  disabled={!hasClip}
                  onPress={() => {
                    triggerHapticSelection();
                    onUpdateAnimation({ [tab]: preset });
                  }}
                  style={[
                    styles.animCard,
                    active && styles.animCardActive,
                    !hasClip && panelStyles.actionChipDisabled,
                  ]}>
                  <View style={styles.thumbWrap}>
                    <MiniAnimationThumb
                      kind={tab}
                      preset={preset}
                      active={active}
                    />
                    {active ? (
                      <View style={panelStyles.thumbCheckBadge}>
                        <AppIcon name="check" size={9} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.animLabel, active && styles.animLabelActive]}>
                    {preset === 'none' ? 'None' : preset}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <StudioSlider
            testID="anim-duration-slider"
            label="Duration"
            icon="clock"
            value={(anim.durationMs ?? 600) / 1000}
            min={0.2}
            max={2.5}
            step={0.1}
            disabled={!hasClip}
            formatValue={v => `${v.toFixed(1)}s`}
            onChange={sec =>
              onUpdateAnimation({ durationMs: Math.round(sec * 1000) })
            }
          />
        </View>
      ) : (
        <View style={panelStyles.sectionCard}>
          <View style={panelStyles.sectionHeader}>
            <View style={panelStyles.sectionTitleRow}>
              <AppIcon name="keyframe" size={14} color={colors.ochre} />
              <Text style={panelStyles.sectionTitle}>
                @ {formatTimecode(localTimeMs)}
              </Text>
            </View>
            <Pressable
              testID="add-keyframe-button"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticImpact();
                onAddKeyframe(kfProp, getCurrentPropValue(kfProp), kfEasing);
              }}
              style={[
                styles.addKfBtn,
                !hasClip && panelStyles.actionChipDisabled,
              ]}>
              <AppIcon name="plus" size={12} color={colors.onPrimary} />
              <Text style={styles.addKfText}>Add Key</Text>
            </Pressable>
          </View>

          {/* Visual Keyframe Track Diagram with playhead & diamond pins */}
          <View style={styles.kfTrackDiagram}>
            <View style={styles.kfRail} />
            <View
              style={[
                styles.kfPlayhead,
                { left: `${Math.round(playheadRatio * 100)}%` },
              ]}
            />
            {selectedClip?.keyframes.map(kf => {
              const ratio = Math.min(1, Math.max(0, kf.timeMs / clipDurMs));
              return (
                <View
                  key={`pin-${kf.id}`}
                  style={[
                    styles.kfDiamondPin,
                    { left: `${Math.round(ratio * 100)}%` },
                  ]}
                />
              );
            })}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
            {KEYFRAME_PROPS.map(item => {
              const active = kfProp === item.prop;
              return (
                <Pressable
                  key={item.prop}
                  testID={`kf-prop-${item.prop}`}
                  onPress={() => {
                    triggerHapticSelection();
                    setKfProp(item.prop);
                  }}
                  style={[styles.propChip, active && styles.propChipActive]}>
                  <AppIcon
                    name={item.icon}
                    size={11}
                    color={
                      active ? colors.onSecondaryContainer : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.propChipText,
                      active && styles.propChipTextActive,
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Easing curve selector for keyframe interpolation */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={panelStyles.horizontalRow}>
            {EASING_PRESETS.map(curve => {
              const active = kfEasing === curve.id;
              return (
                <Pressable
                  key={curve.id}
                  testID={`kf-easing-${curve.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    setKfEasing(curve.id);
                  }}
                  style={[styles.propChip, active && styles.propChipActive]}>
                  <Text
                    style={[
                      styles.propChipText,
                      active && styles.propChipTextActive,
                    ]}>
                    {curve.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedClip && selectedClip.keyframes.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
              {selectedClip.keyframes.map(kf => (
                <Pressable
                  key={kf.id}
                  testID={`kf-chip-${kf.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onRemoveKeyframe(kf.id);
                  }}
                  style={styles.kfChip}>
                  <AppIcon name="keyframe" size={11} color={colors.ochre} />
                  <Text style={styles.kfChipText}>
                    {kf.property} · {formatTimecode(kf.timeMs)}
                  </Text>
                  <AppIcon name="close" size={11} color={colors.textMuted} />
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Text style={panelStyles.helperText}>
              Scrub and tap Add Key to pin transform or opacity diamonds.
            </Text>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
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
  thumbWrap: {
    position: 'relative',
  },
  animLabel: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
  },
  animLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  addKfBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addKfText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  kfTrackDiagram: {
    height: 20,
    justifyContent: 'center',
    marginHorizontal: 6,
    position: 'relative',
  },
  kfRail: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfaceContainer,
  },
  kfPlayhead: {
    position: 'absolute',
    top: 1,
    bottom: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: colors.primary,
  },
  kfDiamondPin: {
    position: 'absolute',
    width: 9,
    height: 9,
    marginLeft: -4.5,
    backgroundColor: colors.ochre,
    transform: [{ rotate: '45deg' }],
    borderRadius: 1,
  },
  propChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  propChipActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.primary,
  },
  propChipText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  propChipTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  kfChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.ochre,
  },
  kfChipText: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textPrimary,
  },
});
