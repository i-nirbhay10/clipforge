import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppIcon,
  StudioGradient,
  StudioSlider,
  StudioSliderPreset,
} from '../../../../components';
import {
  MAX_TRACK_VOLUME,
  MIN_TRACK_VOLUME,
  TRACK_VOLUME_STEP,
} from '../../../../store/slices/projectsSlice';
import { colors, radii, typography } from '../../../../theme';
import { TimelineClip } from '../../../../types';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { AudioSourceMode } from '../../../audio';
import { AudioWaveformBar } from '../../../timeline/components/AudioWaveformBar';
import { panelStyles } from './panelStyles';

interface AudioMixPanelProps {
  selectedClip: TimelineClip | null;
  originalVideoClip: TimelineClip | null;
  addedAudioClips: TimelineClip[];
  onToggleOriginalMute: () => void;
  onChangeOriginalVolume: (volume: number) => void;
  onExtractOriginalAudio: () => void;
  onSelectAudioClip: (clipId: string) => void;
  onToggleAudioClipMute: (clipId: string) => void;
  onChangeAudioClipVolume: (clipId: string, volume: number) => void;
  onChangeAudioClipFade: (
    clipId: string,
    fadeInMs: number,
    fadeOutMs: number,
  ) => void;
  onDeleteAudioClip: (clipId: string) => void;
  onSyncAllTrackVolumes: (volume: number) => void;
  onAddAudioTrack: () => void;
  onOpenAudioStudio: (initialMode?: AudioSourceMode) => void;
}

const FADE_OPTIONS = [0, 500, 1500, 3000] as const;
const SYNC_VOLUME_PRESETS: readonly StudioSliderPreset[] = [
  { label: '0%', value: 0 },
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1 },
  { label: '150%', value: MAX_TRACK_VOLUME },
];

export const AudioMixPanel = React.memo(function AudioMixPanelImpl({
  selectedClip,
  originalVideoClip,
  addedAudioClips,
  onToggleOriginalMute,
  onChangeOriginalVolume,
  onExtractOriginalAudio,
  onSelectAudioClip,
  onToggleAudioClipMute,
  onChangeAudioClipVolume,
  onChangeAudioClipFade,
  onDeleteAudioClip,
  onSyncAllTrackVolumes,
  onAddAudioTrack,
  onOpenAudioStudio,
}: AudioMixPanelProps) {
  const [isVolumeSynced, setIsVolumeSynced] = useState(true);
  const activeAudioClip =
    selectedClip?.type === 'audio'
      ? selectedClip
      : addedAudioClips[addedAudioClips.length - 1] ?? null;
  const canSyncTracks = Boolean(originalVideoClip && addedAudioClips.length > 0);

  const handleVideoVolumeChange = (volume: number) => {
    if (canSyncTracks && isVolumeSynced) {
      onSyncAllTrackVolumes(volume);
    } else {
      onChangeOriginalVolume(volume);
    }
  };

  const handleAudioVolumeChange = (clipId: string, volume: number) => {
    if (canSyncTracks && isVolumeSynced) {
      onSyncAllTrackVolumes(volume);
    } else {
      onChangeAudioClipVolume(clipId, volume);
    }
  };

  return (
    <View style={panelStyles.stack}>
      {/* Icon-first graphical audio source tiles */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={panelStyles.horizontalRow}>
        <Pressable
          testID="audio-open-studio"
          onPress={() => {
            triggerHapticSelection();
            onOpenAudioStudio('music');
          }}
          style={panelStyles.toolTile}>
          <View
            style={[
              panelStyles.toolTileBadge,
              panelStyles.toolTileBadgePrimary,
            ]}>
            <AppIcon name="audio" size={16} color={colors.onPrimary} />
          </View>
          <Text style={panelStyles.toolTileLabelActive}>Music</Text>
        </Pressable>

        <Pressable
          testID="audio-open-sfx"
          onPress={() => {
            triggerHapticSelection();
            onOpenAudioStudio('sfx');
          }}
          style={panelStyles.toolTile}>
          <View style={panelStyles.toolTileBadge}>
            <AppIcon name="sparkles" size={16} color={colors.primary} />
          </View>
          <Text style={panelStyles.toolTileLabel}>SFX</Text>
        </Pressable>

        <Pressable
          testID="audio-open-voiceover"
          onPress={() => {
            triggerHapticSelection();
            onOpenAudioStudio('voiceover');
          }}
          style={panelStyles.toolTile}>
          <View
            style={[
              panelStyles.toolTileBadge,
              panelStyles.toolTileBadgeOchre,
            ]}>
            <AppIcon name="mic" size={16} color={colors.ochre} />
          </View>
          <Text style={panelStyles.toolTileLabel}>Voice</Text>
        </Pressable>

        <Pressable
          testID="audio-import-local"
          onPress={() => {
            triggerHapticSelection();
            onAddAudioTrack();
          }}
          style={panelStyles.toolTile}>
          <View
            style={[
              panelStyles.toolTileBadge,
              panelStyles.toolTileBadgeActive,
            ]}>
            <AppIcon
              name="plus"
              size={16}
              color={colors.onSecondaryContainer}
            />
          </View>
          <Text style={panelStyles.toolTileLabel}>Import</Text>
        </Pressable>

        {originalVideoClip ? (
          <Pressable
            testID="audio-extract-original"
            onPress={() => {
              triggerHapticImpact();
              onExtractOriginalAudio();
            }}
            style={panelStyles.toolTile}>
            <View style={panelStyles.toolTileBadge}>
              <AppIcon name="scissors" size={16} color={colors.textPrimary} />
            </View>
            <Text style={panelStyles.toolTileLabel}>Extract</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Original Video Audio Card with live SVG waveform strip */}
      {originalVideoClip ? (
        <View style={panelStyles.sectionCard} testID="audio-original-section">
          <View style={panelStyles.sectionHeader}>
            <View style={styles.trackLead}>
              <View
                style={[
                  styles.audioThumb,
                  originalVideoClip.isMuted && styles.audioThumbMuted,
                ]}>
                <AppIcon
                  name={originalVideoClip.isMuted ? 'volumeMute' : 'film'}
                  size={15}
                  color={
                    originalVideoClip.isMuted ? colors.danger : colors.primary
                  }
                />
              </View>
              <View style={styles.trackMeta}>
                <Text style={panelStyles.sectionTitle}>
                  Original Video Audio
                </Text>
                <View style={styles.inlineWaveWrap}>
                  <AudioWaveformBar
                    seedKey={`orig-${originalVideoClip.id}`}
                    responsive
                    height={16}
                    muted={originalVideoClip.isMuted}
                  />
                </View>
              </View>
            </View>
            <Pressable
              testID="audio-toggle-mute"
              onPress={() => {
                triggerHapticSelection();
                onToggleOriginalMute();
              }}
              style={[
                styles.miniBtn,
                originalVideoClip.isMuted && styles.miniBtnMuted,
              ]}>
              <AppIcon
                name={originalVideoClip.isMuted ? 'volumeMute' : 'volume'}
                size={12}
                color={
                  originalVideoClip.isMuted ? colors.danger : colors.textPrimary
                }
              />
              <Text
                style={[
                  styles.miniBtnText,
                  originalVideoClip.isMuted && styles.miniBtnTextMuted,
                ]}>
                {originalVideoClip.isMuted ? 'Muted' : 'Mute'}
              </Text>
            </Pressable>
          </View>

          <StudioSlider
            testID="original-audio-volume-slider"
            label="Original Volume"
            icon="volume"
            value={originalVideoClip.isMuted ? 0 : originalVideoClip.volume}
            min={MIN_TRACK_VOLUME}
            max={MAX_TRACK_VOLUME}
            step={TRACK_VOLUME_STEP}
            presets={SYNC_VOLUME_PRESETS}
            formatValue={v => `${Math.round(v * 100)}%`}
            onChange={handleVideoVolumeChange}
          />
        </View>
      ) : null}

      {/* Added Audio Tracks with artwork thumbnail + waveform + controls */}
      <View style={panelStyles.sectionCard} testID="audio-added-section">
        <View style={panelStyles.sectionHeader}>
          <View style={panelStyles.sectionTitleRow}>
            <AppIcon name="audio" size={14} color={colors.ochre} />
            <Text style={panelStyles.sectionTitle}>
              Tracks ({addedAudioClips.length})
            </Text>
          </View>
          <View style={styles.sectionHeaderRight}>
            {canSyncTracks ? (
              <Pressable
                testID="audio-volume-sync-toggle"
                accessibilityRole="switch"
                accessibilityState={{ checked: isVolumeSynced }}
                accessibilityLabel={
                  isVolumeSynced
                    ? 'Audio and video volumes synchronized'
                    : 'Synchronize audio and video volumes'
                }
                onPress={() => {
                  triggerHapticSelection();
                  setIsVolumeSynced(prev => !prev);
                }}
                style={[
                  styles.syncPill,
                  isVolumeSynced && styles.syncPillActive,
                ]}>
                <AppIcon
                  name="link"
                  size={11}
                  color={
                    isVolumeSynced
                      ? colors.onSecondaryContainer
                      : colors.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.syncPillText,
                    isVolumeSynced && styles.syncPillTextActive,
                  ]}>
                  {isVolumeSynced ? 'Vol Synced' : 'Sync Vol'}
                </Text>
              </Pressable>
            ) : null}
            {activeAudioClip ? (
              <Text style={panelStyles.monoValue}>
                {formatTimecode(activeAudioClip.timelineDurationMs)}
              </Text>
            ) : null}
          </View>
        </View>

        {addedAudioClips.length === 0 ? (
          <Text style={panelStyles.helperText}>
            Tap Music, SFX, Voice, or Import above to layer audio on the
            timeline.
          </Text>
        ) : (
          <View style={styles.trackList}>
            {addedAudioClips.map(clip => {
              const selected = activeAudioClip?.id === clip.id;
              return (
                <Pressable
                  key={clip.id}
                  testID={`added-audio-row-${clip.id}`}
                  onPress={() => onSelectAudioClip(clip.id)}
                  style={[styles.trackRow, selected && styles.trackRowSelected]}>
                  <View style={styles.trackCover}>
                    <StudioGradient
                      colors={
                        selected
                          ? ['#005C55', '#0F766E']
                          : ['#D97706', '#A15600']
                      }
                      direction="diagonal"
                    />
                    <AppIcon name="audio" size={15} color="#FFFFFF" />
                  </View>

                  <View style={styles.trackMeta}>
                    <View style={styles.trackTopLine}>
                      <Text numberOfLines={1} style={styles.trackName}>
                        {clip.displayName}
                      </Text>
                      <Text style={styles.trackSub}>
                        {formatTimecode(clip.timelineDurationMs)}
                      </Text>
                    </View>
                    <View style={styles.inlineWaveWrap}>
                      <AudioWaveformBar
                        seedKey={clip.id}
                        responsive
                        height={16}
                        muted={clip.isMuted}
                      />
                    </View>
                  </View>

                  <Pressable
                    testID={`editor-audio-mute-${clip.id}`}
                    onPress={() => onToggleAudioClipMute(clip.id)}
                    style={[
                      styles.iconSquare,
                      clip.isMuted && styles.deleteSquare,
                    ]}>
                    <AppIcon
                      name={clip.isMuted ? 'volumeMute' : 'volume'}
                      size={14}
                      color={clip.isMuted ? colors.danger : colors.textPrimary}
                    />
                  </Pressable>

                  <Pressable
                    testID={`editor-audio-delete-${clip.id}`}
                    onPress={() => {
                      triggerHapticImpact();
                      onDeleteAudioClip(clip.id);
                    }}
                    style={[styles.iconSquare, styles.deleteSquare]}>
                    <AppIcon name="trash" size={14} color={colors.danger} />
                  </Pressable>
                </Pressable>
              );
            })}

            {activeAudioClip ? (
              <>
                <StudioSlider
                  testID="added-audio-volume-slider"
                  label={`${activeAudioClip.displayName} Volume`}
                  icon="volume"
                  value={activeAudioClip.isMuted ? 0 : activeAudioClip.volume}
                  min={MIN_TRACK_VOLUME}
                  max={MAX_TRACK_VOLUME}
                  step={TRACK_VOLUME_STEP}
                  presets={SYNC_VOLUME_PRESETS}
                  formatValue={v => `${Math.round(v * 100)}%`}
                  onChange={v =>
                    handleAudioVolumeChange(activeAudioClip.id, v)
                  }
                />

                {/* Visual Fade In / Out ramp pills */}
                <View style={styles.fadeRow}>
                  <View style={styles.fadeLabelWrap}>
                    <AppIcon name="sliders" size={12} color={colors.ochre} />
                    <Text style={styles.fadeLabel}>Fade</Text>
                  </View>
                  <View style={styles.fadeChips}>
                    {FADE_OPTIONS.map(ms => {
                      const active =
                        activeAudioClip.fadeInMs === ms &&
                        activeAudioClip.fadeOutMs === ms;
                      return (
                        <Pressable
                          key={ms}
                          testID={`audio-fade-${ms}`}
                          onPress={() => {
                            triggerHapticSelection();
                            onChangeAudioClipFade(activeAudioClip.id, ms, ms);
                          }}
                          style={[
                            styles.fadeChip,
                            active && styles.fadeChipActive,
                          ]}>
                          <Text
                            style={[
                              styles.fadeChipText,
                              active && styles.fadeChipTextActive,
                            ]}>
                            {ms === 0 ? 'Off' : `${(ms / 1000).toFixed(1)}s`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  trackLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  sectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  syncPillActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.accentBorder,
  },
  syncPillText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  syncPillTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  audioThumb: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioThumbMuted: {
    backgroundColor: colors.dangerSoft,
  },
  trackCover: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineWaveWrap: {
    marginTop: 2,
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniBtnMuted: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  miniBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  miniBtnTextMuted: {
    color: colors.danger,
  },
  trackList: {
    gap: 8,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  trackRowSelected: {
    borderColor: colors.ochre,
    borderWidth: 1.5,
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
  },
  trackTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  trackName: {
    ...typography.bodyMedium,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  trackSub: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  iconSquare: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteSquare: {
    backgroundColor: colors.dangerSoft,
  },
  fadeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fadeLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fadeLabel: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  fadeChips: {
    flexDirection: 'row',
    gap: 6,
  },
  fadeChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  fadeChipActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.primary,
  },
  fadeChipText: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  fadeChipTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
});
