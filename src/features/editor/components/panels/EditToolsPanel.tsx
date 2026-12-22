import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppIcon, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import { CropPreset, SpeedRampPresetId, TimelineClip } from '../../../../types';
import {
  SPEED_RAMP_PRESETS,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { panelStyles } from './panelStyles';

interface EditToolsPanelProps {
  selectedClip: TimelineClip | null;
  initialSubTab?: 'cut' | 'transform' | 'speed';
  onOpenPrecisionTrim: () => void;
  onSplit: () => void;
  onFreezeFrame?: () => void;
  onTrimEnd: (deltaMs: number) => void;
  onChangeSpeed: (speed: number) => void;
  onSelectSpeedRamp?: (presetId: SpeedRampPresetId) => void;
  onRotate: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onChangeScale: (scale: number) => void;
  onSelectCrop: (crop: CropPreset) => void;
  onToggleReverse: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const CROP_PRESETS: readonly {
  id: CropPreset;
  label: string;
  boxW: number;
  boxH: number;
}[] = [
  { id: 'original', label: 'Orig', boxW: 22, boxH: 18 },
  { id: '9:16', label: '9:16', boxW: 13, boxH: 22 },
  { id: '16:9', label: '16:9', boxW: 24, boxH: 14 },
  { id: '1:1', label: '1:1', boxW: 18, boxH: 18 },
  { id: '4:5', label: '4:5', boxW: 16, boxH: 20 },
];

type EditSubTab = 'cut' | 'transform' | 'speed';

export const EditToolsPanel = React.memo(function EditToolsPanelImpl({
  selectedClip,
  initialSubTab = 'cut',
  onOpenPrecisionTrim,
  onSplit,
  onFreezeFrame,
  onTrimEnd,
  onChangeSpeed,
  onSelectSpeedRamp,
  onRotate,
  onFlipHorizontal,
  onFlipVertical,
  onChangeScale,
  onSelectCrop,
  onToggleReverse,
  onDuplicate,
  onDelete,
}: EditToolsPanelProps) {
  const [subTab, setSubTab] = useState<EditSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const hasClip = Boolean(selectedClip);
  const canFreeze = Boolean(selectedClip && selectedClip.type === 'video' && onFreezeFrame);
  const currentSpeed = selectedClip?.playbackSpeed ?? 1;
  const currentSpeedRamp: SpeedRampPresetId = selectedClip?.speedRamp ?? 'none';
  const currentScale = selectedClip?.transform.scale ?? 1;
  const currentCrop: CropPreset =
    selectedClip?.transform.cropPreset ?? 'original';
  const currentRotation = selectedClip?.transform.rotationDeg ?? 0;
  const isFlipH = Boolean(selectedClip?.transform.flipH);
  const isFlipV = Boolean(selectedClip?.transform.flipV);
  const isReversed = Boolean(selectedClip?.isReversed);

  return (
    <View style={panelStyles.stack}>
      {/* Icon + label sub-category switcher */}
      <View style={panelStyles.subTabRow}>
        {(
          [
            { id: 'cut', label: 'Cut', icon: 'scissors' },
            { id: 'transform', label: 'Transform', icon: 'crop' },
            { id: 'speed', label: 'Speed', icon: 'gauge' },
          ] as const
        ).map(tab => {
          const active = subTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              testID={`edit-subtab-${tab.id}`}
              onPress={() => {
                triggerHapticSelection();
                setSubTab(tab.id);
              }}
              style={[
                panelStyles.subTabBtn,
                active && panelStyles.subTabBtnActive,
              ]}>
              <AppIcon
                name={tab.icon}
                size={13}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  panelStyles.subTabText,
                  active && panelStyles.subTabTextActive,
                ]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {subTab === 'cut' ? (
        <View style={panelStyles.stack}>
          <View style={panelStyles.sectionGroup}>
            <View style={panelStyles.sectionEyebrowRow}>
              <Text style={panelStyles.sectionEyebrow}>Quick Actions</Text>
              <Text style={panelStyles.sectionHint}>
                Applied at current playhead
              </Text>
            </View>
            {/* Graphical icon-first video action tiles */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
            <Pressable
              testID="edit-action-split"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticImpact();
                onSplit();
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  panelStyles.toolTileBadgePrimary,
                ]}>
                <AppIcon name="scissors" size={16} color={colors.onPrimary} />
              </View>
              <Text style={panelStyles.toolTileLabelActive}>Split</Text>
            </Pressable>

            <Pressable
              testID="edit-action-precision-trim"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onOpenPrecisionTrim();
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  panelStyles.toolTileBadgeActive,
                ]}>
                <AppIcon
                  name="sliders"
                  size={16}
                  color={colors.onSecondaryContainer}
                />
              </View>
              <Text style={panelStyles.toolTileLabel}>Trim</Text>
            </Pressable>

            {onFreezeFrame ? (
              <Pressable
                testID="edit-action-freeze"
                disabled={!canFreeze}
                onPress={() => {
                  triggerHapticImpact();
                  onFreezeFrame();
                }}
                style={[
                  panelStyles.toolTile,
                  !canFreeze && panelStyles.toolTileDisabled,
                ]}>
                <View
                  style={[
                    panelStyles.toolTileBadge,
                    panelStyles.toolTileBadgeOchre,
                  ]}>
                  <AppIcon name="image" size={16} color={colors.ochre} />
                </View>
                <Text style={panelStyles.toolTileLabel}>Freeze</Text>
              </Pressable>
            ) : null}

            <Pressable
              testID="edit-action-trim-minus"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onTrimEnd(-500);
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View style={panelStyles.toolTileBadge}>
                <AppIcon
                  name="stepBack"
                  size={16}
                  color={colors.textPrimary}
                />
              </View>
              <Text style={panelStyles.toolTileLabel}>-0.5s</Text>
            </Pressable>

            <Pressable
              testID="edit-action-trim-plus"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onTrimEnd(500);
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View style={panelStyles.toolTileBadge}>
                <AppIcon
                  name="stepForward"
                  size={16}
                  color={colors.textPrimary}
                />
              </View>
              <Text style={panelStyles.toolTileLabel}>+0.5s</Text>
            </Pressable>

            <Pressable
              testID="edit-action-duplicate"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onDuplicate();
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View style={panelStyles.toolTileBadge}>
                <AppIcon name="copy" size={16} color={colors.textPrimary} />
              </View>
              <Text style={panelStyles.toolTileLabel}>Copy</Text>
            </Pressable>

            <Pressable
              testID="edit-action-delete"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticImpact();
                onDelete();
              }}
              style={[
                panelStyles.toolTile,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  panelStyles.toolTileBadgeDanger,
                ]}>
                <AppIcon name="trash" size={16} color={colors.danger} />
              </View>
              <Text style={panelStyles.toolTileLabelDanger}>Delete</Text>
            </Pressable>
          </ScrollView>
          </View>

          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="edit-speed-slider"
              label="Playback Pace"
              icon="gauge"
              value={currentSpeed}
              min={0.25}
              max={4}
              step={0.25}
              disabled={!hasClip}
              formatValue={val => `${val.toFixed(2).replace(/\.00$/, '.0')}x`}
              presets={[
                { label: '0.5x', value: 0.5 },
                { label: '1x', value: 1 },
                { label: '1.5x', value: 1.5 },
                { label: '2x', value: 2 },
              ]}
              onChange={onChangeSpeed}
            />
          </View>
        </View>
      ) : null}

      {subTab === 'transform' ? (
        <View style={panelStyles.stack}>
          <View style={panelStyles.sectionGroup}>
            <View style={panelStyles.sectionEyebrowRow}>
              <Text style={panelStyles.sectionEyebrow}>Orientation &amp; Crop</Text>
              <Text style={panelStyles.sectionHint}>
                Or pinch &amp; rotate on preview
              </Text>
            </View>
            {/* Graphical Rotate & Flip tiles */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
            <Pressable
              testID="edit-action-rotate"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onRotate();
              }}
              style={[
                panelStyles.toolTile,
                currentRotation !== 0 && panelStyles.toolTileActive,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  currentRotation !== 0 && panelStyles.toolTileBadgeActive,
                ]}>
                <AppIcon
                  name="rotate"
                  size={16}
                  color={
                    currentRotation !== 0
                      ? colors.onSecondaryContainer
                      : colors.primary
                  }
                />
              </View>
              <Text
                style={[
                  panelStyles.toolTileLabel,
                  currentRotation !== 0 && panelStyles.toolTileLabelActive,
                ]}>
                {currentRotation}°
              </Text>
            </Pressable>

            <Pressable
              testID="edit-action-flip-h"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onFlipHorizontal();
              }}
              style={[
                panelStyles.toolTile,
                isFlipH && panelStyles.toolTileActive,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  isFlipH && panelStyles.toolTileBadgeActive,
                ]}>
                <AppIcon
                  name="flipH"
                  size={16}
                  color={
                    isFlipH ? colors.onSecondaryContainer : colors.textPrimary
                  }
                />
              </View>
              <Text
                style={[
                  panelStyles.toolTileLabel,
                  isFlipH && panelStyles.toolTileLabelActive,
                ]}>
                Flip H
              </Text>
            </Pressable>

            <Pressable
              testID="edit-action-flip-v"
              disabled={!hasClip}
              onPress={() => {
                triggerHapticSelection();
                onFlipVertical();
              }}
              style={[
                panelStyles.toolTile,
                isFlipV && panelStyles.toolTileActive,
                !hasClip && panelStyles.toolTileDisabled,
              ]}>
              <View
                style={[
                  panelStyles.toolTileBadge,
                  isFlipV && panelStyles.toolTileBadgeActive,
                ]}>
                <AppIcon
                  name="flipV"
                  size={16}
                  color={
                    isFlipV ? colors.onSecondaryContainer : colors.textPrimary
                  }
                />
              </View>
              <Text
                style={[
                  panelStyles.toolTileLabel,
                  isFlipV && panelStyles.toolTileLabelActive,
                ]}>
                Flip V
              </Text>
            </Pressable>

            {/* Proportional visual crop frame diagram cards */}
            {CROP_PRESETS.map(preset => {
              const active = currentCrop === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  testID={`edit-crop-${preset.id}`}
                  disabled={!hasClip}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectCrop(preset.id);
                  }}
                  style={[
                    panelStyles.toolTile,
                    active && panelStyles.toolTileActive,
                    !hasClip && panelStyles.toolTileDisabled,
                  ]}>
                  <View style={styles.cropDiagramStage}>
                    <View
                      style={[
                        styles.cropDiagramBox,
                        { width: preset.boxW, height: preset.boxH },
                        active && styles.cropDiagramBoxActive,
                      ]}>
                      <View style={styles.cropGridH} />
                      <View style={styles.cropGridV} />
                    </View>
                  </View>
                  <Text
                    style={[
                      panelStyles.toolTileLabel,
                      active && panelStyles.toolTileLabelActive,
                    ]}>
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          </View>

          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="edit-scale-slider"
              label="Zoom / Frame Scale"
              icon="fullscreen"
              value={currentScale}
              min={0.5}
              max={2}
              step={0.05}
              disabled={!hasClip}
              formatValue={val => `${Math.round(val * 100)}%`}
              presets={[
                { label: '75%', value: 0.75 },
                { label: '100%', value: 1 },
                { label: '125%', value: 1.25 },
                { label: '150%', value: 1.5 },
              ]}
              onChange={onChangeScale}
            />
          </View>
        </View>
      ) : null}

      {subTab === 'speed' ? (
        <View style={panelStyles.stack}>
          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="edit-speed-slider-detail"
              label="Constant Speed"
              icon="gauge"
              value={currentSpeed}
              min={0.25}
              max={4}
              step={0.25}
              disabled={!hasClip}
              formatValue={val => `${val.toFixed(2).replace(/\.00$/, '.0')}x`}
              presets={[
                { label: '0.25x', value: 0.25 },
                { label: '0.5x', value: 0.5 },
                { label: '1x', value: 1 },
                { label: '2x', value: 2 },
                { label: '4x', value: 4 },
              ]}
              onChange={onChangeSpeed}
            />
          </View>

          {/* Interactive SVG Speed Ramp Velocity Curves */}
          {onSelectSpeedRamp ? (
            <View style={panelStyles.sectionCard} testID="edit-speed-ramps">
              <View style={panelStyles.sectionHeader}>
                <View style={panelStyles.sectionTitleRow}>
                  <AppIcon name="sparkles" size={13} color={colors.ochre} />
                  <Text style={panelStyles.sectionTitle}>Speed Ramps</Text>
                </View>
                <Text style={panelStyles.monoValue}>
                  {currentSpeedRamp === 'none'
                    ? 'Flat'
                    : SPEED_RAMP_PRESETS.find(p => p.id === currentSpeedRamp)
                        ?.label ?? 'Curve'}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rampRow}>
                {SPEED_RAMP_PRESETS.map(preset => {
                  const active = currentSpeedRamp === preset.id;
                  const svgW = 54;
                  const svgH = 26;
                  const coords = preset.points.map(pt => ({
                    x: Number((4 + pt.t * (svgW - 8)).toFixed(1)),
                    y: Number(
                      (
                        svgH -
                        4 -
                        ((Math.min(3.2, Math.max(0.25, pt.speed)) - 0.25) /
                          2.95) *
                          (svgH - 8)
                      ).toFixed(1),
                    ),
                  }));
                  const pathD = coords
                    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x} ${c.y}`)
                    .join(' ');
                  const strokeColor = active ? colors.primary : colors.ochre;

                  return (
                    <Pressable
                      key={preset.id}
                      testID={`speed-ramp-${preset.id}`}
                      disabled={!hasClip}
                      onPress={() => {
                        triggerHapticSelection();
                        onSelectSpeedRamp(preset.id);
                      }}
                      style={[
                        styles.rampCard,
                        active && styles.rampCardActive,
                        !hasClip && panelStyles.toolTileDisabled,
                      ]}>
                      <Svg width={svgW} height={svgH}>
                        <Path
                          d={pathD}
                          stroke={strokeColor}
                          strokeWidth={2}
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {coords.map((c, idx) => (
                          <Circle
                            key={idx}
                            cx={c.x}
                            cy={c.y}
                            r={2.1}
                            fill={strokeColor}
                          />
                        ))}
                      </Svg>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.rampLabel,
                          active && styles.rampLabelActive,
                        ]}>
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={panelStyles.sectionCard}>
            <View style={panelStyles.sectionHeader}>
              <View style={styles.reverseMetaRow}>
                <View
                  style={[
                    panelStyles.toolTileBadge,
                    isReversed
                      ? panelStyles.toolTileBadgeOchre
                      : undefined,
                  ]}>
                  <AppIcon
                    name="reverse"
                    size={16}
                    color={isReversed ? colors.ochre : colors.textSecondary}
                  />
                </View>
                <View style={styles.reverseTextCol}>
                  <Text style={panelStyles.sectionTitle}>Reverse Direction</Text>
                  <Text style={panelStyles.helperText}>
                    {isReversed
                      ? 'Playing backward from end to start'
                      : 'Rewind frames for dramatic reveal cuts'}
                  </Text>
                </View>
              </View>
              <Pressable
                testID="edit-action-reverse"
                disabled={!hasClip}
                onPress={() => {
                  triggerHapticImpact();
                  onToggleReverse();
                }}
                style={[
                  panelStyles.actionChip,
                  isReversed && panelStyles.actionChipActive,
                  !hasClip && panelStyles.actionChipDisabled,
                ]}>
                <Text
                  style={[
                    panelStyles.actionChipText,
                    isReversed && panelStyles.actionChipTextActive,
                  ]}>
                  {isReversed ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  cropDiagramStage: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cropDiagramBox: {
    borderWidth: 1.6,
    borderColor: colors.outline,
    borderRadius: 3,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cropDiagramBoxActive: {
    borderColor: colors.primary,
    backgroundColor: colors.secondaryContainer,
  },
  cropGridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  cropGridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: colors.borderSubtle,
  },
  reverseMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  reverseTextCol: {
    gap: 1,
  },
  rampRow: {
    gap: 7,
    paddingVertical: 2,
  },
  rampCard: {
    width: 68,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    gap: 4,
  },
  rampCardActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  rampLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  rampLabelActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
});
