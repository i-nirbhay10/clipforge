import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import { formatTimecode, triggerHapticSelection } from '../../../utils';

interface TextTimelineStripProps {
  videoClips: TimelineClip[];
  textClips: TimelineClip[];
  selectedTextClip: TimelineClip | null;
  totalDurationMs: number;
  onSelectTextClip: (clip: TimelineClip) => void;
  onAdjustTiming: (nextStartMs: number, nextDurationMs: number) => void;
}

const PIXELS_PER_SEC = 44;
const TEXT_STRIP_CONTENT_H = 70;

export const TextTimelineStrip = React.memo(function TextTimelineStripImpl({
  videoClips,
  textClips,
  selectedTextClip,
  totalDurationMs,
  onSelectTextClip,
  onAdjustTiming,
}: TextTimelineStripProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const expandProgress = useSharedValue(1);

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
    height: expandProgress.value * TEXT_STRIP_CONTENT_H,
    opacity: expandProgress.value,
  }));

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(1 - expandProgress.value) * 180}deg` }],
  }));

  const laneWidth = Math.max(
    320,
    Math.ceil(Math.max(totalDurationMs, 10_000) / 1000) * PIXELS_PER_SEC + 60,
  );

  return (
    <View style={styles.container} testID="bottom-text-timeline">
      <View style={styles.headerRow}>
        <Pressable
          testID="text-timeline-collapse-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          onPress={handleToggle}
          style={styles.headerToggle}>
          <Animated.View style={chevronStyle}>
            <AppIcon name="chevronDown" size={13} color={colors.textSecondary} />
          </Animated.View>
          <AppIcon name="text" size={12} color={colors.accent} />
          <Text style={styles.title}>TEXT TIMELINE</Text>
        </Pressable>
        {selectedTextClip ? (
          <View style={styles.timingControls}>
            <Pressable
              testID="text-duration-shorter"
              onPress={() =>
                onAdjustTiming(
                  selectedTextClip.timelineStartMs,
                  Math.max(500, selectedTextClip.timelineDurationMs - 500),
                )
              }
              style={styles.miniBtn}>
              <Text style={styles.miniBtnText}>-0.5s</Text>
            </Pressable>
            <Text style={styles.durationLabel}>
              {formatTimecode(selectedTextClip.timelineDurationMs)}
            </Text>
            <Pressable
              testID="text-duration-longer"
              onPress={() =>
                onAdjustTiming(
                  selectedTextClip.timelineStartMs,
                  selectedTextClip.timelineDurationMs + 500,
                )
              }
              style={styles.miniBtn}>
              <Text style={styles.miniBtnText}>+0.5s</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.durationLabel}>
            {textClips.length} {textClips.length === 1 ? 'cue' : 'cues'}
          </Text>
        )}
      </View>

      <Animated.View
        pointerEvents={isExpanded ? 'auto' : 'none'}
        style={[styles.animatedDrawer, drawerStyle]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          <View style={{ width: laneWidth }}>
            {/* Reference video strip */}
            <View style={styles.refLane}>
              <View style={styles.laneIconBadge}>
                <AppIcon name="film" size={12} color={colors.textSecondary} />
              </View>
              {videoClips.map(clip => {
                const left =
                  26 + (clip.timelineStartMs / 1000) * PIXELS_PER_SEC;
                const width = Math.max(
                  40,
                  (clip.timelineDurationMs / 1000) * PIXELS_PER_SEC,
                );
                return (
                  <View
                    key={clip.id}
                    style={[styles.videoRef, { left, width }]}>
                    <Text numberOfLines={1} style={styles.videoRefText}>
                      {clip.displayName}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Text & Subtitles Track */}
            <View style={styles.textLane}>
              <View style={styles.laneIconBadge}>
                <AppIcon name="text" size={11} color={colors.accentText} />
              </View>
              {textClips.length === 0 ? (
                <View style={styles.emptyTrack}>
                  <Text style={styles.emptyTrackText}>
                    Tap Add Text to place a title or subtitle cue
                  </Text>
                </View>
              ) : (
                textClips.map(clip => {
                  const isSelected = clip.id === selectedTextClip?.id;
                  const left =
                    26 + (clip.timelineStartMs / 1000) * PIXELS_PER_SEC;
                  const width = Math.max(
                    74,
                    (clip.timelineDurationMs / 1000) * PIXELS_PER_SEC,
                  );
                  return (
                    <Pressable
                      key={clip.id}
                      testID={`text-timeline-clip-${clip.id}`}
                      onPress={() => onSelectTextClip(clip)}
                      style={[
                        styles.textBlock,
                        { left, width },
                        isSelected && styles.textBlockSelected,
                      ]}>
                      <Text numberOfLines={1} style={styles.textBlockTitle}>
                        {clip.textStyle?.content ?? clip.displayName}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.secondaryBackground,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: 4,
  },
  headerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  laneIconBadge: {
    position: 'absolute',
    left: 2,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.overline,
    fontSize: 10,
    letterSpacing: 1.4,
    color: colors.accent,
  },
  timingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: colors.cliporaSurface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniBtnText: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textPrimary,
  },
  durationLabel: {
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
    height: 24,
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 4,
  },
  textLane: {
    height: 40,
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
  videoRef: {
    position: 'absolute',
    height: 20,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  videoRefText: {
    ...typography.caption,
    fontSize: 9,
    color: colors.cliporaTextMuted,
  },
  emptyTrack: {
    marginLeft: 26,
    height: 32,
    borderRadius: radii.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  emptyTrackText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.accent,
  },
  textBlock: {
    position: 'absolute',
    height: 32,
    borderRadius: radii.xs,
    backgroundColor: colors.accentMuted,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  textBlockSelected: {
    backgroundColor: colors.gradientPurple,
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  textBlockTitle: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
