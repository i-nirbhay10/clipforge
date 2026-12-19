import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppIcon } from '../../../components';
import { NativeVideoSurface } from '../../editor';
import { colors, radii, spacing, typography } from '../../../theme';
import { AspectRatioPreset, TimelineClip } from '../../../types';
import { formatTimecode } from '../../../utils';
import { TrimDragEdge } from './PrecisionTrimTimeline';

interface TrimSplitPreviewProps {
  clip: TimelineClip;
  aspectRatio: AspectRatioPreset;
  playheadSourceMs: number;
  selectedDurationMs: number;
  isPlaying: boolean;
  activeDragEdge: TrimDragEdge;
}

function getRatioValue(preset: AspectRatioPreset): number {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '9:16':
    default:
      return 9 / 16;
  }
}

export const TrimSplitPreview = React.memo(function TrimSplitPreviewImpl({
  clip,
  aspectRatio,
  playheadSourceMs,
  selectedDurationMs,
  isPlaying,
  activeDragEdge,
}: TrimSplitPreviewProps) {
  const { width, height } = useWindowDimensions();
  const maxW = width - spacing.lg * 2;
  const maxH = Math.min(height * 0.42, 340);
  const ratio = getRatioValue(aspectRatio);

  let canvasW = maxW;
  let canvasH = canvasW / ratio;
  if (canvasH > maxH) {
    canvasH = maxH;
    canvasW = canvasH * ratio;
  }

  const isTrimming = activeDragEdge === 'start' || activeDragEdge === 'end';

  return (
    <View style={styles.stage}>
      <View
        style={[
          styles.frame,
          { width: Math.round(canvasW), height: Math.round(canvasH) },
          isTrimming && styles.frameTrimming,
        ]}>
        <View
          style={[
            styles.mediaLayer,
            { transform: [{ rotate: `${clip.transform.rotationDeg}deg` }] },
          ]}>
          {clip.thumbnailUri ? (
            <Image
              source={{ uri: clip.thumbnailUri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.fallbackFill}>
              <AppIcon name="film" size={32} color={colors.accent} />
              <Text style={styles.fallbackName}>{clip.displayName}</Text>
            </View>
          )}
          {clip.type === 'video' && clip.mediaSourceUri ? (
            <NativeVideoSurface
              sourceUri={clip.mediaSourceUri}
              paused={!isPlaying}
              seekPositionMs={playheadSourceMs}
              volume={clip.isMuted ? 0 : clip.volume}
              playbackSpeed={clip.playbackSpeed}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </View>

        {/* Live Visual Feedback HUD while dragging trim handles or playhead */}
        {activeDragEdge ? (
          <View style={styles.hudBadge} testID="trim-live-hud">
            <View style={styles.hudDot} />
            <Text style={styles.hudLabel}>
              {activeDragEdge === 'start'
                ? `IN  ${formatTimecode(playheadSourceMs)}`
                : activeDragEdge === 'end'
                  ? `OUT  ${formatTimecode(playheadSourceMs)}`
                  : `SEEK  ${formatTimecode(playheadSourceMs)}`}
            </Text>
            <Text style={styles.hudDivider}>|</Text>
            <Text style={styles.hudDuration}>
              {formatTimecode(selectedDurationMs)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.canvasSurface,
  },
  frame: {
    backgroundColor: colors.canvasSurface,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  frameTrimming: {
    borderColor: colors.gradientPurple,
    borderWidth: 2,
  },
  mediaLayer: {
    width: '100%',
    height: '100%',
  },
  fallbackFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.cardBackground,
  },
  fallbackName: {
    ...typography.caption,
    color: colors.cliporaTextMuted,
  },
  hudBadge: {
    position: 'absolute',
    top: spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(25, 28, 27, 0.88)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  hudDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.ochre,
  },
  hudLabel: {
    ...typography.mono,
    fontSize: 11,
    color: '#FFFFFF',
  },
  hudDivider: {
    ...typography.mono,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.35)',
  },
  hudDuration: {
    ...typography.mono,
    fontSize: 11,
    color: '#FBBF24',
  },
});
