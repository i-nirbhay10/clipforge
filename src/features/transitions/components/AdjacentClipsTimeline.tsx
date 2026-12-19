import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import { formatTimecode } from '../../../utils';

interface AdjacentClipsTimelineProps {
  videoClips: TimelineClip[];
  selectedTargetClipId: string;
  onSelectTransitionSeam: (incomingClipId: string) => void;
}

export function AdjacentClipsTimeline({
  videoClips,
  selectedTargetClipId,
  onSelectTransitionSeam,
}: AdjacentClipsTimelineProps) {
  return (
    <View style={styles.container} testID="adjacent-clips-timeline">
      <View style={styles.headerRow}>
        <Text style={styles.label}>CLIP TIMELINE &amp; TRANSITION SEAMS</Text>
        <Text style={styles.countText}>
          {Math.max(0, videoClips.length - 1)}{' '}
          {videoClips.length - 1 === 1 ? 'cut' : 'cuts'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.trackRow}>
        {videoClips.map((clip, index) => {
          const isIncomingSelected = clip.id === selectedTargetClipId;
          const nextClip = videoClips[index + 1];
          const isOutgoingOfSelected = nextClip?.id === selectedTargetClipId;
          const hasTransition = Boolean(clip.transitionIn);

          return (
            <React.Fragment key={clip.id}>
              {/* Transition Indicator between previous clip and this clip */}
              {index > 0 ? (
                <Pressable
                  testID={`transition-seam-${clip.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Transition before ${clip.displayName}`}
                  onPress={() => onSelectTransitionSeam(clip.id)}
                  style={[
                    styles.seamButton,
                    hasTransition && styles.seamButtonApplied,
                    isIncomingSelected && styles.seamButtonSelected,
                  ]}>
                  <View style={styles.seamDiamond} />
                  {clip.transitionIn ? (
                    <Text style={styles.seamDuration}>
                      {(clip.transitionIn.durationMs / 1000).toFixed(1)}s
                    </Text>
                  ) : null}
                </Pressable>
              ) : null}

              {/* Adjacent Video Clip Filmstrip Block */}
              <Pressable
                onPress={() => {
                  if (index > 0) {
                    onSelectTransitionSeam(clip.id);
                  } else if (nextClip) {
                    onSelectTransitionSeam(nextClip.id);
                  }
                }}
                style={[
                  styles.clipBlock,
                  (isIncomingSelected || isOutgoingOfSelected) &&
                    styles.clipBlockHighlighted,
                ]}>
                {clip.thumbnailUri ? (
                  <View style={[StyleSheet.absoluteFill, styles.thumbStrip]}>
                    <Image
                      source={{ uri: clip.thumbnailUri }}
                      style={styles.thumbSlice}
                      resizeMode="cover"
                    />
                    <Image
                      source={{ uri: clip.thumbnailUri }}
                      style={styles.thumbSlice}
                      resizeMode="cover"
                    />
                    <Image
                      source={{ uri: clip.thumbnailUri }}
                      style={styles.thumbSlice}
                      resizeMode="cover"
                    />
                  </View>
                ) : (
                  <View style={styles.clipFill} />
                )}
                <View style={styles.clipFooter}>
                  <Text numberOfLines={1} style={styles.clipName}>
                    Clip {index + 1}
                  </Text>
                  <Text style={styles.clipDur}>
                    {formatTimecode(clip.timelineDurationMs)}
                  </Text>
                </View>
              </Pressable>
            </React.Fragment>
          );
        })}
      </ScrollView>
    </View>
  );
}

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
  label: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 1.3,
    color: colors.accent,
  },
  countText: {
    ...typography.mono,
    fontSize: 10,
    color: colors.cliporaTextMuted,
  },
  trackRow: {
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    paddingVertical: 4,
  },
  clipBlock: {
    width: 122,
    height: 54,
    borderRadius: radii.sm,
    backgroundColor: '#1A1832',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
    position: 'relative',
  },
  clipBlockHighlighted: {
    borderColor: colors.gradientPurple,
  },
  thumbStrip: {
    flexDirection: 'row',
    opacity: 0.78,
  },
  thumbSlice: {
    flex: 1,
    height: '100%',
    borderRightWidth: 0.5,
    borderRightColor: colors.canvasSurface,
  },
  clipFill: {
    flex: 1,
    backgroundColor: colors.accentSoft,
  },
  clipFooter: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clipName: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    backgroundColor: colors.scrimDark,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  clipDur: {
    ...typography.mono,
    fontSize: 9,
    color: '#FFFFFF',
    backgroundColor: colors.scrimDark,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  seamButton: {
    width: 34,
    height: 34,
    marginHorizontal: -6,
    zIndex: 4,
    borderRadius: 17,
    backgroundColor: colors.surfaceContainerHigh,
    borderWidth: 1.8,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seamButtonApplied: {
    backgroundColor: colors.primary,
    borderColor: '#FFFFFF',
  },
  seamButtonSelected: {
    backgroundColor: colors.ochre,
    borderColor: '#FFFFFF',
    borderWidth: 2.2,
  },
  seamDiamond: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  seamDuration: {
    position: 'absolute',
    bottom: -14,
    ...typography.mono,
    fontSize: 9,
    color: colors.textPrimary,
  },
});
