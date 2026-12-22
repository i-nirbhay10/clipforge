import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon } from '../../../components';
import { AudioWaveformBar } from '../../timeline';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import { formatTimecode, triggerHapticSelection } from '../../../utils';
import { useAudioWaveform } from '../hooks/useAudioWaveform';

interface AudioDeckClipItemProps {
  clip: TimelineClip;
  videoEndMs: number;
  isSelected: boolean;
  onSelect: (clipId: string) => void;
  onDelete?: (clipId: string) => void;
}

const AudioDeckClipItem = React.memo(function AudioDeckClipItemImpl({
  clip,
  videoEndMs,
  isSelected,
  onSelect,
  onDelete,
}: AudioDeckClipItemProps) {
  const peaks = useAudioWaveform(clip.mediaSourceUri, Boolean(clip.mediaSourceUri));
  const left = 28 + (clip.timelineStartMs / 1000) * PIXELS_PER_SEC;
  const rawWidth = (clip.timelineDurationMs / 1000) * PIXELS_PER_SEC;
  const maxRightPx =
    videoEndMs > 0 ? 28 + (videoEndMs / 1000) * PIXELS_PER_SEC : Number.POSITIVE_INFINITY;
  const maxAllowedWidth = Math.max(24, maxRightPx - left);
  const width = Math.min(maxAllowedWidth, Math.max(40, rawWidth));

  return (
    <Pressable
      testID={`audio-timeline-clip-${clip.id}`}
      onPress={() => onSelect(clip.id)}
      style={[
        styles.audioClipBlock,
        { left, width },
        isSelected && styles.audioClipSelected,
      ]}>
      <AudioWaveformBar
        seedKey={clip.id}
        width={Math.max(16, width - 12)}
        height={34}
        muted={clip.isMuted}
        peaks={peaks}
      />
      <View style={styles.clipOverlayRow}>
        <Text numberOfLines={1} style={styles.clipTitle}>
          {clip.displayName}
        </Text>
        <Text style={styles.clipDuration}>
          {formatTimecode(clip.timelineDurationMs)}
        </Text>
      </View>
      {clip.fadeInMs > 0 ? (
        <View style={styles.fadeInTag}>
          <Text style={styles.fadeTagText}>FI</Text>
        </View>
      ) : null}
      {clip.fadeOutMs > 0 && !isSelected ? (
        <View style={styles.fadeOutTag}>
          <Text style={styles.fadeTagText}>FO</Text>
        </View>
      ) : null}
      {isSelected && onDelete ? (
        <Pressable
          testID={`audio-timeline-delete-${clip.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${clip.displayName}`}
          hitSlop={6}
          onPress={() => {
            triggerHapticSelection();
            onDelete(clip.id);
          }}
          style={styles.quickDeleteTag}>
          <AppIcon name="close" size={9} color="#FFFFFF" />
        </Pressable>
      ) : null}
    </Pressable>
  );
});

interface AudioTimelineDeckProps {
  videoClips: TimelineClip[];
  audioClips: TimelineClip[];
  selectedAudioClipId: string | null;
  totalDurationMs: number;
  isVideoAudioMuted: boolean;
  onSelectAudioClip: (clipId: string) => void;
  onDeleteAudioClip?: (clipId: string) => void;
  onToggleVideoAudioMute: () => void;
}

const PIXELS_PER_SEC = 40;
const REF_LANE_H = 30;
const AUDIO_LANE_H = 56;

function assignAudioLayers(clips: TimelineClip[]): TimelineClip[][] {
  if (clips.length === 0) {
    return [[]];
  }
  const sorted = [...clips].sort(
    (a, b) => a.timelineStartMs - b.timelineStartMs,
  );
  const layers: TimelineClip[][] = [];
  for (const clip of sorted) {
    let placed = false;
    for (const layer of layers) {
      const last = layer[layer.length - 1];
      if (!last || last.timelineStartMs + last.timelineDurationMs <= clip.timelineStartMs + 100) {
        layer.push(clip);
        placed = true;
        break;
      }
    }
    if (!placed) {
      if (layers.length < 3) {
        layers.push([clip]);
      } else {
        layers[layers.length - 1]!.push(clip);
      }
    }
  }
  return layers;
}

export const AudioTimelineDeck = React.memo(function AudioTimelineDeckImpl({
  videoClips,
  audioClips,
  selectedAudioClipId,
  totalDurationMs,
  isVideoAudioMuted,
  onSelectAudioClip,
  onDeleteAudioClip,
  onToggleVideoAudioMute,
}: AudioTimelineDeckProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const expandProgress = useSharedValue(1);
  const audioLayers = assignAudioLayers(audioClips);
  // Keep visible deck height constant (1 audio lane height) when adding multiple
  // audio layers so the Audio Studio timeline never expands or pushes controls.
  const visibleDeckHeight = REF_LANE_H + AUDIO_LANE_H + 6;
  const needsVerticalLayerScroll = audioLayers.length > 1;

  const videoEndMs = videoClips.reduce(
    (maxEnd, clip) =>
      Math.max(maxEnd, clip.timelineStartMs + clip.timelineDurationMs),
    0,
  );
  const effectiveDurationMs = videoEndMs > 0 ? videoEndMs : totalDurationMs;

  const handleToggle = useCallback(() => {
    triggerHapticSelection();
    setIsExpanded(prev => {
      const next = !prev;
      expandProgress.value = withTiming(next ? 1 : 0, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
      return next;
    });
  }, [expandProgress]);

  const drawerStyle = useAnimatedStyle(() => ({
    height: expandProgress.value * visibleDeckHeight,
    opacity: expandProgress.value,
  }));

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(1 - expandProgress.value) * 180}deg` }],
  }));

  const laneWidth = Math.max(
    240,
    28 + (Math.max(effectiveDurationMs, 1000) / 1000) * PIXELS_PER_SEC + 28,
  );

  return (
    <View style={styles.container} testID="audio-timeline-deck">
      <View style={styles.headerRow}>
        <Pressable
          testID="audio-timeline-collapse-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          onPress={handleToggle}
          style={styles.headerToggle}>
          <Animated.View style={chevronStyle}>
            <AppIcon name="chevronDown" size={13} color={colors.textSecondary} />
          </Animated.View>
          <AppIcon name="audio" size={13} color={colors.accent} />
          <Text style={styles.title}>
            Audio Timeline{audioLayers.length > 1 ? ` · ${audioLayers.length} Layers` : ''}
          </Text>
        </Pressable>
        <View style={styles.headerRight}>
          {videoClips.length > 0 ? (
            <Pressable
              testID="audio-mute-original-video"
              accessibilityRole="button"
              onPress={() => {
                triggerHapticSelection();
                onToggleVideoAudioMute();
              }}
              style={[
                styles.origMutePill,
                isVideoAudioMuted && styles.origMutePillActive,
              ]}>
              <AppIcon
                name={isVideoAudioMuted ? 'volumeMute' : 'volume'}
                size={11}
                color={isVideoAudioMuted ? colors.danger : colors.textSecondary}
              />
              <Text
                style={[
                  styles.origMuteText,
                  isVideoAudioMuted && styles.origMuteTextActive,
                ]}>
                {isVideoAudioMuted ? 'Original Muted' : 'Mute Original'}
              </Text>
            </Pressable>
          ) : null}
          <Text style={styles.totalMeta}>
            {formatTimecode(effectiveDurationMs)}
          </Text>
        </View>
      </View>

      <Animated.View
        pointerEvents={isExpanded ? 'auto' : 'none'}
        style={[styles.animatedDrawer, drawerStyle]}>
        <ScrollView
          scrollEnabled={needsVerticalLayerScroll}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            <View style={{ width: laneWidth }}>
              {/* Reference video strip for visual synchronization */}
              <View style={styles.refLane}>
                <View style={styles.laneIconBadge}>
                  <AppIcon name="film" size={12} color={colors.textSecondary} />
                </View>
                {videoClips.map(clip => {
                  const left =
                    28 + (clip.timelineStartMs / 1000) * PIXELS_PER_SEC;
                  const width = Math.max(
                    24,
                    (clip.timelineDurationMs / 1000) * PIXELS_PER_SEC,
                  );
                  return (
                    <View
                      key={clip.id}
                      style={[styles.videoRefBlock, { left, width }]}>
                      <Text numberOfLines={1} style={styles.videoRefText}>
                        {clip.displayName}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Multi-layer Audio Waveform Tracks (A1, A2, A3) */}
              {audioClips.length === 0 ? (
                <View style={styles.audioLane}>
                  <View style={styles.laneIconBadge}>
                    <AppIcon name="audio" size={12} color={colors.success} />
                  </View>
                  <View style={styles.emptyLane}>
                    <Text style={styles.emptyLaneText}>
                      Tap Play to preview trending tracks, or + Use to layer
                      music, SFX, or voiceover
                    </Text>
                  </View>
                </View>
              ) : (
                audioLayers.map((layerClips, layerIdx) => (
                  <View key={`audio-layer-${layerIdx}`} style={styles.audioLane}>
                    <View style={styles.laneIconBadge}>
                      <Text style={styles.layerTagText}>A{layerIdx + 1}</Text>
                    </View>
                    {layerClips.map(clip => (
                      <AudioDeckClipItem
                        key={clip.id}
                        clip={clip}
                        videoEndMs={videoEndMs}
                        isSelected={clip.id === selectedAudioClipId}
                        onSelect={onSelectAudioClip}
                        onDelete={onDeleteAudioClip}
                      />
                    ))}
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </ScrollView>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.secondaryBackground,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: 6,
  },
  headerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  origMutePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  origMutePillActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: colors.dangerBorder,
  },
  origMuteText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  origMuteTextActive: {
    color: colors.danger,
  },
  layerTagText: {
    ...typography.mono,
    fontSize: 9,
    fontWeight: '700',
    color: colors.success,
  },
  laneIconBadge: {
    position: 'absolute',
    left: 2,
    width: 22,
    height: 22,
    borderRadius: radii.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 1.4,
    color: colors.accent,
  },
  totalMeta: {
    ...typography.mono,
    fontSize: 11,
    color: colors.cliporaTextMuted,
  },
  scrollContent: {
    paddingHorizontal: spacing.sm,
  },
  animatedDrawer: {
    overflow: 'hidden',
  },
  refLane: {
    height: 28,
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 4,
  },
  audioLane: {
    height: 58,
    position: 'relative',
    justifyContent: 'center',
  },
  laneTag: {
    position: 'absolute',
    left: 2,
    ...typography.mono,
    fontSize: 10,
    color: colors.textMuted,
  },
  videoRefBlock: {
    position: 'absolute',
    height: 22,
    borderRadius: 5,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  videoRefText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.cliporaTextMuted,
  },
  emptyLane: {
    marginLeft: 28,
    alignSelf: 'flex-start',
    maxWidth: 300,
    minHeight: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  emptyLaneText: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 15,
    color: colors.accent,
  },
  audioClipBlock: {
    position: 'absolute',
    height: 50,
    borderRadius: radii.sm,
    backgroundColor: colors.trackAudio,
    borderWidth: 1.5,
    borderColor: colors.ochreBorder,
    paddingHorizontal: 6,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  audioClipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.primary,
    borderWidth: 2,
  },
  clipOverlayRow: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  clipTitle: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  clipDuration: {
    ...typography.mono,
    fontSize: 9,
    color: colors.textPrimary,
  },
  fadeInTag: {
    position: 'absolute',
    top: 3,
    left: 4,
    backgroundColor: colors.gradientPurple,
    borderRadius: 3,
    paddingHorizontal: 3,
  },
  fadeOutTag: {
    position: 'absolute',
    top: 3,
    right: 4,
    backgroundColor: colors.gradientBlue,
    borderRadius: 3,
    paddingHorizontal: 3,
  },
  fadeTagText: {
    ...typography.mono,
    fontSize: 8,
    color: '#FFFFFF',
  },
  quickDeleteTag: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
