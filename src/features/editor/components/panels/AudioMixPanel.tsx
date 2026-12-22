import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { colors, radii, shadows, typography } from '../../../../theme';
import { TimelineClip } from '../../../../types';
import {
  formatDuration,
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import {
  AudioCatalogTrack,
  AudioSourceMode,
  getFeaturedTrendingTracks,
  pauseAudioTrackPreview,
  prefetchFeaturedCatalogAudio,
  resolvePlayableCatalogTrackUri,
  startAudioTrackPreview,
  stopAudioTrackPreview,
} from '../../../audio';
import { AudioWaveformBar } from '../../../timeline/components/AudioWaveformBar';

interface AudioMixPanelProps {
  selectedClip: TimelineClip | null;
  hasOriginalVideo: boolean;
  addedAudioClips: TimelineClip[];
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
  onToggleBeatMarkers?: (clip: TimelineClip) => void;
  onAddAudioTrack: () => void;
  onQuickAddCatalogTrack?: (track: AudioCatalogTrack) => void;
  onOpenAudioStudio: (initialMode?: AudioSourceMode) => void;
}

const FADE_OPTIONS = [0, 500, 1500, 3000] as const;
const MUSIC_HERO_GRADIENT = ['#0F766E', '#005C55'] as const;
const SELECTED_TRACK_GRADIENT = ['#0F766E', '#005C55'] as const;
const IDLE_TRACK_GRADIENT = ['#D97706', '#A15600'] as const;

const SYNC_VOLUME_PRESETS: readonly StudioSliderPreset[] = [
  { label: '0%', value: 0 },
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1 },
  { label: '150%', value: MAX_TRACK_VOLUME },
];

export const AudioMixPanel = React.memo(function AudioMixPanelImpl({
  selectedClip,
  hasOriginalVideo,
  addedAudioClips,
  onExtractOriginalAudio,
  onSelectAudioClip,
  onToggleAudioClipMute,
  onChangeAudioClipVolume,
  onChangeAudioClipFade,
  onDeleteAudioClip,
  onSyncAllTrackVolumes,
  onToggleBeatMarkers,
  onAddAudioTrack,
  onQuickAddCatalogTrack,
  onOpenAudioStudio,
}: AudioMixPanelProps) {
  const [isVolumeSynced, setIsVolumeSynced] = useState(true);
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(
    null,
  );
  const previewReqRef = useRef(0);

  const featuredTracks = useMemo(() => getFeaturedTrendingTracks(), []);
  const addedClipByTitle = useMemo(() => {
    const map = new Map<string, TimelineClip>();
    for (const clip of addedAudioClips) {
      map.set(clip.displayName, clip);
    }
    return map;
  }, [addedAudioClips]);

  useEffect(() => {
    prefetchFeaturedCatalogAudio();
    return () => {
      previewReqRef.current += 1;
      stopAudioTrackPreview();
    };
  }, []);

  const handleToggleQuickPreview = useCallback(
    async (track: AudioCatalogTrack) => {
      if (previewingTrackId === track.id) {
        previewReqRef.current += 1;
        pauseAudioTrackPreview();
        setPreviewingTrackId(null);
        return;
      }
      const reqId = previewReqRef.current + 1;
      previewReqRef.current = reqId;
      stopAudioTrackPreview();
      setPreviewingTrackId(track.id);

      const uri = await resolvePlayableCatalogTrackUri(track);
      if (previewReqRef.current !== reqId) {
        return;
      }
      if (!uri) {
        setPreviewingTrackId(null);
        return;
      }
      const started = await startAudioTrackPreview({
        uri,
        startMs: track.hookStartMs > 0 ? track.hookStartMs : 0,
        endMs: track.durationMs,
      });
      if (previewReqRef.current !== reqId) {
        stopAudioTrackPreview();
        return;
      }
      if (!started) {
        setPreviewingTrackId(null);
      }
    },
    [previewingTrackId],
  );

  const handleQuickAddTrack = useCallback(
    (track: AudioCatalogTrack) => {
      if (previewingTrackId) {
        previewReqRef.current += 1;
        stopAudioTrackPreview();
        setPreviewingTrackId(null);
      }
      if (onQuickAddCatalogTrack) {
        onQuickAddCatalogTrack(track);
      } else {
        onOpenAudioStudio('music');
      }
    },
    [onOpenAudioStudio, onQuickAddCatalogTrack, previewingTrackId],
  );

  const activeAudioIndex =
    selectedClip?.type === 'audio'
      ? Math.max(
          0,
          addedAudioClips.findIndex(clip => clip.id === selectedClip.id),
        )
      : Math.max(0, addedAudioClips.length - 1);
  const activeAudioClip =
    selectedClip?.type === 'audio'
      ? selectedClip
      : addedAudioClips[addedAudioClips.length - 1] ?? null;

  const canSyncTracks = Boolean(hasOriginalVideo && addedAudioClips.length > 0);
  const activeAudioVolumePct = activeAudioClip
    ? activeAudioClip.isMuted
      ? 0
      : Math.round(activeAudioClip.volume * 100)
    : 0;

  const handleAudioVolumeChange = (clipId: string, volume: number) => {
    if (canSyncTracks && isVolumeSynced) {
      onSyncAllTrackVolumes(volume);
    } else {
      onChangeAudioClipVolume(clipId, volume);
    }
  };

  return (
    <View style={styles.container}>
      {/* 1. Studio Audio Source Deck */}
      <View style={styles.sourceDeck}>
        <Pressable
          testID="audio-open-studio"
          accessibilityRole="button"
          accessibilityLabel="Open Music Library"
          onPress={() => {
            triggerHapticSelection();
            onOpenAudioStudio('music');
          }}
          style={({ pressed }) => [
            styles.musicHeroCard,
            pressed && styles.pressed,
          ]}>
          <StudioGradient
            colors={MUSIC_HERO_GRADIENT}
            direction="horizontal"
          />
          <View style={styles.musicHeroIconWell}>
            <AppIcon name="audio" size={18} color={colors.onPrimary} />
          </View>
          <View style={styles.musicHeroCopy}>
            <Text style={styles.musicHeroTitle}>Music Library</Text>
            <Text numberOfLines={1} style={styles.musicHeroSubtitle}>
              Curated CC0 soundtracks, ambient beds &amp; hits
            </Text>
          </View>
          <View style={styles.musicHeroActionPill}>
            <Text style={styles.musicHeroActionText}>Browse</Text>
            <AppIcon
              name="chevronRight"
              size={13}
              color={colors.onPrimary}
            />
          </View>
        </Pressable>

        {/* Instant 1-tap Trending Picks: preview & add directly without leaving Editor */}
        {onQuickAddCatalogTrack && featuredTracks.length > 0 ? (
          <View style={styles.quickPicksSection} testID="audio-quick-picks">
            <View style={styles.quickPicksHeader}>
              <View style={styles.quickPicksTitleGroup}>
                <AppIcon name="sparkles" size={11} color={colors.ochre} />
                <Text style={styles.quickPicksLabel}>QUICK PICKS</Text>
              </View>
              <Text style={styles.quickPicksHint}>Tap play to audition</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickPicksRow}>
              {featuredTracks.map(track => {
                const isPreviewing = previewingTrackId === track.id;
                const existingClip = addedClipByTitle.get(track.title) ?? null;
                return (
                  <View
                    key={track.id}
                    style={[
                      styles.quickPickCard,
                      isPreviewing && styles.quickPickCardActive,
                    ]}>
                    <Pressable
                      testID={`quick-music-preview-${track.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isPreviewing
                          ? `Pause ${track.title}`
                          : `Preview ${track.title}`
                      }
                      onPress={() => {
                        triggerHapticSelection();
                        handleToggleQuickPreview(track).catch(() => {});
                      }}
                      style={styles.quickPickArt}>
                      <StudioGradient
                        colors={track.artworkColors}
                        direction="diagonal"
                      />
                      <AppIcon
                        name={isPreviewing ? 'pause' : 'play'}
                        size={11}
                        color="#FFFFFF"
                      />
                    </Pressable>

                    <View style={styles.quickPickMeta}>
                      <Text numberOfLines={1} style={styles.quickPickTitle}>
                        {track.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.quickPickSub}>
                        {formatDuration(track.durationMs)}
                      </Text>
                    </View>

                    {existingClip ? (
                      <Pressable
                        testID={`quick-music-remove-${track.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${track.title} from timeline`}
                        onPress={() => {
                          triggerHapticImpact();
                          onDeleteAudioClip(existingClip.id);
                        }}
                        style={({ pressed }) => [
                          styles.quickPickRemoveBtn,
                          pressed && styles.pressed,
                        ]}>
                        <AppIcon name="trash" size={11} color={colors.danger} />
                      </Pressable>
                    ) : (
                      <Pressable
                        testID={`quick-music-add-${track.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${track.title} to timeline`}
                        onPress={() => {
                          triggerHapticImpact();
                          handleQuickAddTrack(track);
                        }}
                        style={({ pressed }) => [
                          styles.quickPickAddBtn,
                          pressed && styles.pressed,
                        ]}>
                        <AppIcon
                          name="plus"
                          size={11}
                          color={colors.onPrimary}
                        />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.quickActionGrid}>
          <Pressable
            testID="audio-open-sfx"
            accessibilityRole="button"
            accessibilityLabel="Sound Effects"
            onPress={() => {
              triggerHapticSelection();
              onOpenAudioStudio('sfx');
            }}
            style={({ pressed }) => [
              styles.quickTile,
              pressed && styles.pressed,
            ]}>
            <View style={[styles.quickTileIcon, styles.quickTileIconTeal]}>
              <AppIcon name="sparkles" size={15} color={colors.primary} />
            </View>
            <Text style={styles.quickTileLabel}>SFX</Text>
          </Pressable>

          <Pressable
            testID="audio-open-voiceover"
            accessibilityRole="button"
            accessibilityLabel="Record Voiceover"
            onPress={() => {
              triggerHapticSelection();
              onOpenAudioStudio('voiceover');
            }}
            style={({ pressed }) => [
              styles.quickTile,
              pressed && styles.pressed,
            ]}>
            <View style={[styles.quickTileIcon, styles.quickTileIconOchre]}>
              <AppIcon name="mic" size={15} color={colors.ochre} />
            </View>
            <Text style={styles.quickTileLabel}>Voice</Text>
          </Pressable>

          <Pressable
            testID="audio-import-local"
            accessibilityRole="button"
            accessibilityLabel="Import local audio"
            onPress={() => {
              triggerHapticSelection();
              onAddAudioTrack();
            }}
            style={({ pressed }) => [
              styles.quickTile,
              pressed && styles.pressed,
            ]}>
            <View style={[styles.quickTileIcon, styles.quickTileIconSage]}>
              <AppIcon
                name="plus"
                size={15}
                color={colors.onSecondaryContainer}
              />
            </View>
            <Text style={styles.quickTileLabel}>Import</Text>
          </Pressable>

          {hasOriginalVideo ? (
            <Pressable
              testID="audio-extract-original"
              accessibilityRole="button"
              accessibilityLabel="Extract audio from video"
              onPress={() => {
                triggerHapticImpact();
                onExtractOriginalAudio();
              }}
              style={({ pressed }) => [
                styles.quickTile,
                pressed && styles.pressed,
              ]}>
              <View style={styles.quickTileIcon}>
                <AppIcon
                  name="scissors"
                  size={15}
                  color={colors.textPrimary}
                />
              </View>
              <Text style={styles.quickTileLabel}>Extract</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* 2. Master Mix Console Bar */}
      <View style={styles.consoleBar}>
        <Text style={styles.consoleBarLabel}>ACTIVE MIX</Text>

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
            style={({ pressed }) => [
              styles.syncSwitch,
              isVolumeSynced && styles.syncSwitchActive,
              pressed && styles.pressed,
            ]}>
            <View
              style={[
                styles.syncDot,
                isVolumeSynced && styles.syncDotActive,
              ]}
            />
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
                styles.syncSwitchText,
                isVolumeSynced && styles.syncSwitchTextActive,
              ]}>
              {isVolumeSynced ? 'Vol Synced' : 'Sync Vol'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* 3. A1+ Layered Audio Tracks Channel Strip */}
      <View
        testID="audio-added-section"
        style={[styles.channelCard, styles.channelCardOchre]}>
        <View style={styles.channelHeader}>
          <View style={styles.channelTitleGroup}>
            <View style={[styles.channelTag, styles.channelTagOchre]}>
              <AppIcon name="audio" size={11} color={colors.ochre} />
              <Text style={styles.channelTagTextOchre}>A1+</Text>
            </View>
            <View style={styles.channelNameWrap}>
              <Text style={styles.channelTitle}>Layered Tracks</Text>
              <Text style={styles.channelSubtitle}>
                {addedAudioClips.length === 0
                  ? 'Auto-fitted to your video length'
                  : 'Select a track below to adjust volume, fades, or beat snap'}
              </Text>
            </View>
          </View>

          {activeAudioClip ? (
            <View style={styles.durationChip}>
              <AppIcon name="clock" size={10} color={colors.textSecondary} />
              <Text style={styles.durationChipText}>
                {formatTimecode(activeAudioClip.timelineDurationMs)}
              </Text>
            </View>
          ) : null}
        </View>

        {addedAudioClips.length === 0 ? (
          <View style={styles.emptyDeck}>
            <View style={styles.emptyIconCircle}>
              <AppIcon name="audio" size={18} color={colors.ochre} />
            </View>
            <View style={styles.emptyCopy}>
              <Text style={styles.emptyTitle}>Ready for your first track</Text>
              <Text style={styles.emptyHelper}>
                Pick a Quick Pick, record a voiceover, or import a local file.
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.tracksBody}>
            <View style={styles.trackList}>
              {addedAudioClips.map((clip, index) => {
                const selected = activeAudioClip?.id === clip.id;
                const clipVolPct = clip.isMuted
                  ? 0
                  : Math.round(clip.volume * 100);
                const hasFade = clip.fadeInMs > 0 || clip.fadeOutMs > 0;
                return (
                  <Pressable
                    key={clip.id}
                    testID={`added-audio-row-${clip.id}`}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectAudioClip(clip.id);
                    }}
                    style={[
                      styles.trackRow,
                      selected && styles.trackRowSelected,
                    ]}>
                    <View style={styles.trackCover}>
                      <StudioGradient
                        colors={
                          selected
                            ? SELECTED_TRACK_GRADIENT
                            : IDLE_TRACK_GRADIENT
                        }
                        direction="diagonal"
                      />
                      <Text style={styles.trackCoverIndex}>A{index + 1}</Text>
                    </View>

                    <View style={styles.trackMeta}>
                      <View style={styles.trackTopLine}>
                        <Text numberOfLines={1} style={styles.trackName}>
                          {clip.displayName}
                        </Text>
                        <View style={styles.trackBadgeCluster}>
                          {hasFade ? (
                            <View style={styles.fadeMiniBadge}>
                              <Text style={styles.fadeMiniBadgeText}>
                                {(
                                  Math.max(clip.fadeInMs, clip.fadeOutMs) / 1000
                                ).toFixed(1)}
                                s
                              </Text>
                            </View>
                          ) : null}
                          <Text
                            style={[
                              styles.trackSubMono,
                              clip.isMuted && styles.trackSubMonoMuted,
                            ]}>
                            {clip.isMuted ? 'MUTE' : `${clipVolPct}%`}
                          </Text>
                          <Text style={styles.trackSubMono}>
                            {formatTimecode(clip.timelineDurationMs)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.inlineWaveWrap}>
                        <AudioWaveformBar
                          seedKey={clip.id}
                          responsive
                          height={15}
                          muted={clip.isMuted}
                        />
                      </View>
                    </View>

                    <View style={styles.trackActions}>
                      <Pressable
                        testID={`editor-audio-mute-${clip.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={
                          clip.isMuted
                            ? `Unmute ${clip.displayName}`
                            : `Mute ${clip.displayName}`
                        }
                        onPress={() => {
                          triggerHapticSelection();
                          onToggleAudioClipMute(clip.id);
                        }}
                        style={({ pressed }) => [
                          styles.iconActionBtn,
                          clip.isMuted && styles.iconActionBtnDanger,
                          pressed && styles.pressed,
                        ]}>
                        <AppIcon
                          name={clip.isMuted ? 'volumeMute' : 'volume'}
                          size={14}
                          color={
                            clip.isMuted ? colors.danger : colors.textPrimary
                          }
                        />
                      </Pressable>

                      <Pressable
                        testID={`editor-audio-delete-${clip.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${clip.displayName}`}
                        onPress={() => {
                          triggerHapticImpact();
                          onDeleteAudioClip(clip.id);
                        }}
                        style={({ pressed }) => [
                          styles.iconActionBtn,
                          styles.iconActionBtnDanger,
                          pressed && styles.pressed,
                        ]}>
                        <AppIcon
                          name="trash"
                          size={14}
                          color={colors.danger}
                        />
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Focused Active Audio Track Inspector */}
            {activeAudioClip ? (
              <View style={styles.inspectorWell}>
                <View style={styles.inspectorHeader}>
                  <View style={styles.inspectorLabelGroup}>
                    <View style={styles.inspectorIndexPill}>
                      <Text style={styles.inspectorIndexText}>
                        A{activeAudioIndex + 1}
                      </Text>
                    </View>
                    <Text numberOfLines={1} style={styles.inspectorTitle}>
                      {activeAudioClip.displayName}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.levelBadge,
                      activeAudioClip.isMuted && styles.levelBadgeMuted,
                    ]}>
                    <Text
                      style={[
                        styles.levelBadgeText,
                        activeAudioClip.isMuted && styles.levelBadgeTextMuted,
                      ]}>
                      {activeAudioClip.isMuted
                        ? 'MUTE'
                        : `${activeAudioVolumePct}%`}
                    </Text>
                  </View>
                </View>

                <StudioSlider
                  testID="added-audio-volume-slider"
                  label={`${activeAudioClip.displayName} Volume`}
                  hideHeader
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

                {/* Segmented Fade In / Out Selector */}
                <View style={styles.fadeSection}>
                  <View style={styles.fadeLabelWrap}>
                    <AppIcon name="sliders" size={12} color={colors.ochre} />
                    <Text style={styles.fadeLabel}>Fade In / Out</Text>
                  </View>
                  <View style={styles.fadeSegmentTrack}>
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
                            styles.fadeSegment,
                            active && styles.fadeSegmentActive,
                          ]}>
                          <Text
                            style={[
                              styles.fadeSegmentText,
                              active && styles.fadeSegmentTextActive,
                            ]}>
                            {ms === 0 ? 'Off' : `${(ms / 1000).toFixed(1)}s`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Beat Detection & Auto-Sync Markers Toggle */}
                {onToggleBeatMarkers ? (
                  <View style={styles.beatsRow}>
                    <View style={styles.fadeLabelWrap}>
                      <AppIcon name="keyframe" size={12} color={colors.ochre} />
                      <Text style={styles.fadeLabel}>Beat Snap Markers</Text>
                    </View>
                    <Pressable
                      testID="audio-beats-toggle"
                      accessibilityRole="switch"
                      accessibilityState={{
                        checked: Boolean(activeAudioClip.beatMarkersMs?.length),
                      }}
                      onPress={() => {
                        triggerHapticSelection();
                        onToggleBeatMarkers(activeAudioClip);
                      }}
                      style={({ pressed }) => [
                        styles.beatsPill,
                        Boolean(activeAudioClip.beatMarkersMs?.length) &&
                          styles.beatsPillActive,
                        pressed && styles.pressed,
                      ]}>
                      <AppIcon
                        name="sparkles"
                        size={11}
                        color={
                          activeAudioClip.beatMarkersMs?.length
                            ? colors.onPrimary
                            : colors.ochre
                        }
                      />
                      <Text
                        style={[
                          styles.beatsPillText,
                          Boolean(activeAudioClip.beatMarkersMs?.length) &&
                            styles.beatsPillTextActive,
                        ]}>
                        {activeAudioClip.beatMarkersMs?.length
                          ? `${activeAudioClip.beatMarkersMs.length} Beats ON`
                          : 'Detect Beats'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  pressed: {
    opacity: 0.84,
  },
  sourceDeck: {
    gap: 8,
  },
  musicHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: radii.lg,
    overflow: 'hidden',
    ...shadows.card,
  },
  musicHeroIconWell: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  musicHeroCopy: {
    flex: 1,
    minWidth: 0,
  },
  musicHeroTitle: {
    ...typography.subheading,
    fontSize: 13.5,
    color: colors.onPrimary,
  },
  musicHeroSubtitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.onPrimaryContainer,
    marginTop: 1,
  },
  musicHeroActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  musicHeroActionText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  quickPicksSection: {
    gap: 5,
  },
  quickPicksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickPicksTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quickPicksLabel: {
    ...typography.caption,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  quickPicksHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
  },
  quickPicksRow: {
    gap: 7,
    paddingRight: 4,
  },
  quickPickCard: {
    width: 162,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  quickPickCardActive: {
    backgroundColor: colors.cardBackground,
    borderColor: colors.ochre,
  },
  quickPickArt: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPickMeta: {
    flex: 1,
    minWidth: 0,
  },
  quickPickTitle: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  quickPickSub: {
    ...typography.mono,
    fontSize: 9.5,
    color: colors.textMuted,
  },
  quickPickAddBtn: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPickRemoveBtn: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  quickTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  quickTileIcon: {
    width: 26,
    height: 26,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTileIconTeal: {
    backgroundColor: colors.accentSoft,
  },
  quickTileIconOchre: {
    backgroundColor: colors.ochreSoft,
  },
  quickTileIconSage: {
    backgroundColor: colors.secondaryContainer,
  },
  quickTileLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  consoleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  consoleBarLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.textMuted,
  },
  syncSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.border,
  },
  syncSwitchActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.accentBorder,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textMuted,
  },
  syncDotActive: {
    backgroundColor: colors.primary,
  },
  syncSwitchText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  syncSwitchTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  channelCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderLeftWidth: 3.5,
    padding: 11,
    gap: 9,
  },
  channelCardOchre: {
    borderLeftColor: colors.ochre,
  },
  channelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  channelTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  channelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  channelTagOchre: {
    backgroundColor: colors.ochreSoft,
  },
  channelTagTextOchre: {
    ...typography.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.ochre,
  },
  channelNameWrap: {
    flex: 1,
    minWidth: 0,
  },
  channelTitle: {
    ...typography.subheading,
    fontSize: 12.5,
    color: colors.textPrimary,
  },
  channelSubtitle: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
    marginTop: 1,
  },
  levelBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
  },
  levelBadgeMuted: {
    backgroundColor: colors.dangerSoft,
  },
  levelBadgeText: {
    ...typography.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
  },
  levelBadgeTextMuted: {
    color: colors.danger,
  },
  durationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
  },
  durationChipText: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  emptyDeck: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.ochreBorder,
  },
  emptyIconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.ochreSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    flex: 1,
    minWidth: 0,
  },
  emptyTitle: {
    ...typography.bodyMedium,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyHelper: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 15,
    marginTop: 2,
  },
  tracksBody: {
    gap: 10,
  },
  trackList: {
    gap: 7,
  },
  trackRow: {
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
  trackRowSelected: {
    backgroundColor: colors.cardBackground,
    borderColor: colors.ochre,
    borderWidth: 1.5,
  },
  trackCover: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackCoverIndex: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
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
  trackBadgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fadeMiniBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radii.xs,
    backgroundColor: colors.ochreSoft,
  },
  fadeMiniBadgeText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.ochre,
  },
  trackSubMono: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  trackSubMonoMuted: {
    color: colors.danger,
    fontWeight: '700',
  },
  inlineWaveWrap: {
    marginTop: 3,
    height: 15,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  trackActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionBtnDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  inspectorWell: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 10,
    gap: 8,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inspectorLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  inspectorIndexPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: colors.secondaryContainer,
  },
  inspectorIndexText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  inspectorTitle: {
    ...typography.bodyMedium,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  fadeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  fadeLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fadeLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  fadeSegmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainer,
    borderRadius: radii.pill,
    padding: 2,
    gap: 2,
  },
  fadeSegment: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  fadeSegmentActive: {
    backgroundColor: colors.primary,
  },
  fadeSegmentText: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  fadeSegmentTextActive: {
    color: colors.onPrimary,
    fontWeight: '700',
  },
  beatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  beatsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.ochreSoft,
    borderWidth: 1,
    borderColor: colors.ochreBorder,
  },
  beatsPillActive: {
    backgroundColor: colors.ochre,
    borderColor: colors.ochre,
  },
  beatsPillText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.ochre,
  },
  beatsPillTextActive: {
    color: colors.onPrimary,
  },
});
