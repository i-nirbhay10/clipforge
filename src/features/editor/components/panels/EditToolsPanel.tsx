import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioSlider } from '../../../../components';
import { colors } from '../../../../theme';
import { CropPreset, TimelineClip } from '../../../../types';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { panelStyles } from './panelStyles';

interface EditToolsPanelProps {
  selectedClip: TimelineClip | null;
  initialSubTab?: 'cut' | 'transform' | 'speed';
  onOpenPrecisionTrim: () => void;
  onSplit: () => void;
  onTrimEnd: (deltaMs: number) => void;
  onChangeSpeed: (speed: number) => void;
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
  onTrimEnd,
  onChangeSpeed,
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
  const currentSpeed = selectedClip?.playbackSpeed ?? 1;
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

          <StudioSlider
            testID="edit-speed-slider"
            label="Playback Speed"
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
      ) : null}

      {subTab === 'transform' ? (
        <View style={panelStyles.stack}>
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

          <StudioSlider
            testID="edit-scale-slider"
            label="Resize / Scale"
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
      ) : null}

      {subTab === 'speed' ? (
        <View style={panelStyles.stack}>
          <StudioSlider
            testID="edit-speed-slider-detail"
            label="Speed Control"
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
                  <Text style={panelStyles.sectionTitle}>Reverse Clip</Text>
                  <Text style={panelStyles.helperText}>
                    {isReversed ? 'Backward playback active' : 'Play in reverse'}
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
});
