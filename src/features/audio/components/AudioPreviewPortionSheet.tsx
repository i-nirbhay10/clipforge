import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, StudioGradient } from '../../../components';
import { AudioWaveformBar } from '../../timeline';
import { colors, radii, spacing, typography } from '../../../theme';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import { AudioCatalogTrack } from '../data/audioCatalog';
import { useAudioWaveform } from '../hooks/useAudioWaveform';

interface AudioPreviewPortionSheetProps {
  track: AudioCatalogTrack;
  trackUri: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  playbackPositionMs: number;
  rangeStartMs: number;
  rangeEndMs: number;
  videoDurationMs?: number;
  onTogglePlay: () => void;
  onChangeRange: (startMs: number, endMs: number) => void;
  onAddSelection: (startMs: number, endMs: number) => void;
  onOpenLicense: () => void;
  onClose: () => void;
}

const MIN_PORTION_MS = 1000;
const HANDLE_W = 14;

export function AudioPreviewPortionSheet({
  track,
  trackUri,
  isPlaying,
  isLoading,
  playbackPositionMs,
  rangeStartMs,
  rangeEndMs,
  videoDurationMs = 0,
  onTogglePlay,
  onChangeRange,
  onAddSelection,
  onOpenLicense,
  onClose,
}: AudioPreviewPortionSheetProps) {
  const [stripWidth, setStripWidth] = useState(280);
  const peaks = useAudioWaveform(trackUri, Boolean(trackUri), 56);

  const safeDuration = Math.max(MIN_PORTION_MS, track.durationMs);
  const startRatio = Math.max(0, Math.min(1, rangeStartMs / safeDuration));
  const endRatio = Math.max(
    startRatio + MIN_PORTION_MS / safeDuration,
    Math.min(1, rangeEndMs / safeDuration),
  );
  const playRatio = Math.max(
    0,
    Math.min(1, playbackPositionMs / safeDuration),
  );

  const widthSV = useSharedValue(stripWidth);
  const startRatioSV = useSharedValue(startRatio);
  const endRatioSV = useSharedValue(endRatio);
  const dragOriginSV = useSharedValue(0);
  const minGapRatioSV = useSharedValue(
    Math.min(0.5, MIN_PORTION_MS / safeDuration),
  );

  useEffect(() => {
    widthSV.value = Math.max(120, stripWidth);
  }, [stripWidth, widthSV]);

  useEffect(() => {
    startRatioSV.value = startRatio;
    endRatioSV.value = endRatio;
    minGapRatioSV.value = Math.min(0.5, MIN_PORTION_MS / safeDuration);
  }, [endRatio, endRatioSV, minGapRatioSV, safeDuration, startRatio, startRatioSV]);

  const emitRangeFromRatios = useCallback(
    (sRatio: number, eRatio: number) => {
      const nextStart = Math.round((sRatio * safeDuration) / 100) * 100;
      const nextEnd = Math.max(
        nextStart + MIN_PORTION_MS,
        Math.round((eRatio * safeDuration) / 100) * 100,
      );
      onChangeRange(
        Math.max(0, nextStart),
        Math.min(safeDuration, nextEnd),
      );
    },
    [onChangeRange, safeDuration],
  );

  const leftHandleGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          'worklet';
          dragOriginSV.value = startRatioSV.value;
          scheduleOnRN(triggerHapticSelection);
        })
        .onUpdate(e => {
          'worklet';
          const delta = e.translationX / Math.max(120, widthSV.value);
          const maxStart = Math.max(0, endRatioSV.value - minGapRatioSV.value);
          startRatioSV.value = Math.max(
            0,
            Math.min(maxStart, dragOriginSV.value + delta),
          );
        })
        .onEnd(() => {
          'worklet';
          scheduleOnRN(
            emitRangeFromRatios,
            startRatioSV.value,
            endRatioSV.value,
          );
        }),
    [dragOriginSV, emitRangeFromRatios, endRatioSV, minGapRatioSV, startRatioSV, widthSV],
  );

  const rightHandleGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          'worklet';
          dragOriginSV.value = endRatioSV.value;
          scheduleOnRN(triggerHapticSelection);
        })
        .onUpdate(e => {
          'worklet';
          const delta = e.translationX / Math.max(120, widthSV.value);
          const minEnd = Math.min(1, startRatioSV.value + minGapRatioSV.value);
          endRatioSV.value = Math.max(
            minEnd,
            Math.min(1, dragOriginSV.value + delta),
          );
        })
        .onEnd(() => {
          'worklet';
          scheduleOnRN(
            emitRangeFromRatios,
            startRatioSV.value,
            endRatioSV.value,
          );
        }),
    [dragOriginSV, emitRangeFromRatios, endRatioSV, minGapRatioSV, startRatioSV, widthSV],
  );

  const leftMaskStyle = useAnimatedStyle(() => ({
    width: startRatioSV.value * widthSV.value,
  }));

  const rightMaskStyle = useAnimatedStyle(() => ({
    width: (1 - endRatioSV.value) * widthSV.value,
  }));

  const selectionFrameStyle = useAnimatedStyle(() => ({
    left: startRatioSV.value * widthSV.value,
    width: Math.max(
      HANDLE_W * 2,
      (endRatioSV.value - startRatioSV.value) * widthSV.value,
    ),
  }));

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 80) {
      setStripWidth(w);
    }
  }, []);

  const selectedDurationMs = Math.max(
    MIN_PORTION_MS,
    rangeEndMs - rangeStartMs,
  );
  const canUseHook = track.kind === 'music' && track.hookStartMs > 0;
  const canFitVideo =
    videoDurationMs >= MIN_PORTION_MS && safeDuration > videoDurationMs;

  return (
    <View style={styles.container} testID="audio-preview-portion-sheet">
      <StudioGradient preset="surfaceHeader" direction="vertical" />

      {/* Header: Artwork + Title + Play/Pause + Close */}
      <View style={styles.headerRow}>
        <Pressable
          testID="audio-preview-toggle-play"
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause audio preview' : 'Play audio preview'}
          onPress={() => {
            triggerHapticImpact();
            onTogglePlay();
          }}
          style={styles.playArtBtn}>
          <StudioGradient colors={track.artworkColors} direction="diagonal" />
          <AppIcon
            name={isPlaying ? 'pause' : 'play'}
            size={16}
            color="#FFFFFF"
          />
        </Pressable>

        <View style={styles.metaCol}>
          <View style={styles.titleLine}>
            <Text numberOfLines={1} style={styles.trackTitle}>
              {track.title}
            </Text>
            <Pressable
              testID="audio-preview-license-btn"
              onPress={() => {
                triggerHapticSelection();
                onOpenLicense();
              }}
              style={styles.licenseChip}>
              <Text style={styles.licenseChipText}>{track.license.badge}</Text>
            </Pressable>
          </View>
          <Text numberOfLines={1} style={styles.trackSub}>
            {track.artist} · {isLoading ? 'Preparing audio...' : isPlaying ? 'Playing preview' : 'Paused'} ·{' '}
            {formatTimecode(rangeStartMs)}–{formatTimecode(rangeEndMs)} (
            {(selectedDurationMs / 1000).toFixed(1)}s)
          </Text>
        </View>

        <Pressable
          testID="audio-preview-close"
          accessibilityRole="button"
          accessibilityLabel="Close preview player"
          onPress={() => {
            triggerHapticSelection();
            onClose();
          }}
          style={styles.closeBtn}>
          <AppIcon name="close" size={14} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Interactive Waveform + Draggable Start / End Portion Selector */}
      <View style={styles.waveBox} onLayout={handleLayout}>
        <AudioWaveformBar
          seedKey={track.id}
          width={Math.max(120, stripWidth - 8)}
          height={40}
          peaks={peaks}
        />

        {/* Dimmed unselected curtains */}
        <Animated.View
          pointerEvents="none"
          style={[styles.dimLeft, leftMaskStyle]}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.dimRight, rightMaskStyle]}
        />

        {/* Live playback needle */}
        <View
          pointerEvents="none"
          style={[
            styles.playheadNeedle,
            { left: Math.round(playRatio * stripWidth) },
          ]}
        />

        {/* Highlighted selection frame + draggable trim handles */}
        <Animated.View style={[styles.selectionFrame, selectionFrameStyle]}>
          <GestureDetector gesture={leftHandleGesture}>
            <View
              testID="audio-portion-handle-left"
              style={[styles.handle, styles.handleLeft]}>
              <StudioGradient preset="accent" direction="vertical" />
              <View style={styles.handleGrip} />
            </View>
          </GestureDetector>

          <GestureDetector gesture={rightHandleGesture}>
            <View
              testID="audio-portion-handle-right"
              style={[styles.handle, styles.handleRight]}>
              <StudioGradient preset="accent" direction="vertical" />
              <View style={styles.handleGrip} />
            </View>
          </GestureDetector>
        </Animated.View>
      </View>

      {/* Quick Portion Presets + Add Selection CTA */}
      <View style={styles.footerRow}>
        <View style={styles.quickPresets}>
          <Pressable
            testID="audio-portion-full"
            onPress={() => {
              triggerHapticSelection();
              onChangeRange(0, safeDuration);
            }}
            style={styles.presetPill}>
            <Text style={styles.presetText}>Full</Text>
          </Pressable>
          {canUseHook ? (
            <Pressable
              testID="audio-portion-hook"
              onPress={() => {
                triggerHapticSelection();
                const hookEnd = Math.min(
                  safeDuration,
                  track.hookStartMs + 15_000,
                );
                onChangeRange(track.hookStartMs, hookEnd);
              }}
              style={styles.presetPill}>
              <AppIcon name="sparkles" size={11} color={colors.accent} />
              <Text style={styles.presetText}>Hook</Text>
            </Pressable>
          ) : null}
          {canFitVideo ? (
            <Pressable
              testID="audio-portion-fit-video"
              onPress={() => {
                triggerHapticSelection();
                const nextEnd = Math.min(
                  safeDuration,
                  rangeStartMs + videoDurationMs,
                );
                const nextStart = Math.max(0, nextEnd - videoDurationMs);
                onChangeRange(nextStart, nextEnd);
              }}
              style={styles.presetPill}>
              <AppIcon name="film" size={10} color={colors.primary} />
              <Text style={styles.presetText}>Fit Video</Text>
            </Pressable>
          ) : null}
          {safeDuration > 10_000 && !canFitVideo ? (
            <Pressable
              testID="audio-portion-10s"
              onPress={() => {
                triggerHapticSelection();
                onChangeRange(
                  rangeStartMs,
                  Math.min(safeDuration, rangeStartMs + 10_000),
                );
              }}
              style={styles.presetPill}>
              <Text style={styles.presetText}>10s</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="audio-preview-add-selection"
          accessibilityRole="button"
          onPress={() => {
            triggerHapticImpact();
            onAddSelection(rangeStartMs, rangeEndMs);
          }}
          style={({ pressed }) => [
            styles.addBtn,
            pressed && styles.addBtnPressed,
          ]}>
          <StudioGradient preset="accent" direction="diagonal" />
          <AppIcon name="plus" size={13} color={colors.textOnAccent} />
          <Text style={styles.addBtnText}>
            Add {(selectedDurationMs / 1000).toFixed(1)}s
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.cardBackground,
    padding: 10,
    gap: 8,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playArtBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  metaCol: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trackTitle: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  licenseChip: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  licenseChipText: {
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.success,
  },
  trackSub: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.elevatedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveBox: {
    height: 46,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  dimLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(12, 13, 16, 0.68)',
  },
  dimRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(12, 13, 16, 0.68)',
  },
  playheadNeedle: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    width: 2,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
  },
  selectionFrame: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.accent,
  },
  handle: {
    position: 'absolute',
    top: -2,
    bottom: -2,
    width: HANDLE_W,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  handleLeft: {
    left: 0,
    borderTopLeftRadius: 5,
    borderBottomLeftRadius: 5,
  },
  handleRight: {
    right: 0,
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5,
  },
  handleGrip: {
    width: 2.5,
    height: 16,
    borderRadius: 2,
    backgroundColor: colors.textOnAccent,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickPresets: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presetPill: {
    height: 28,
    paddingHorizontal: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.elevatedSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  presetText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  addBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  addBtnPressed: {
    opacity: 0.85,
  },
  addBtnText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
});
