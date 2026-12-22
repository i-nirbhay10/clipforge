import React, { useCallback, useEffect, useMemo } from 'react';
import {
  Image,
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
import Svg, { Polygon } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, SkeletonShimmer, StudioGradient } from '../../../components';
import { useAudioWaveform } from '../../audio';
import { useClipFilmstrip } from '../../media';
import { colors, radii, shadows, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import {
  formatDuration,
  triggerHapticImpact,
  triggerHapticTick,
} from '../../../utils';
import { AudioWaveformBar } from './AudioWaveformBar';

export interface LiveClipAdjustState {
  clipId: string;
  trackKind: 'video' | 'overlay' | 'audio' | 'text';
  mode: 'move' | 'trimStart' | 'trimEnd';
  startMs: number;
  durationMs: number;
  snappedMs: number | null;
}

interface TimelineClipBlockProps {
  clip: TimelineClip;
  pixelsPerSecond: number;
  leadingInset: number;
  isSelected: boolean;
  isLocked?: boolean;
  snapEnabled?: boolean;
  snapTargetsMs?: number[];
  /** Optional upper timeline bound (ms) so audio clips stay fitted within the video timeline. */
  maxTimelineEndMs?: number;
  trackKind: 'video' | 'overlay' | 'audio' | 'text';
  onSelect: (clipId: string) => void;
  onLongPress?: (clipId: string) => void;
  onInlineTrim?: (clipId: string, edge: 'start' | 'end', deltaMs: number) => void;
  onRepositionClip?: (clipId: string, nextStartMs: number) => void;
  onGestureLockChange?: (locked: boolean) => void;
  onLiveAdjustChange?: (state: LiveClipAdjustState | null) => void;
}

const FRAME_TILE_WIDTH = 42;
const MIN_CLIP_WIDTH_PX = 36;
const SNAP_THRESHOLD_PX = 9;
const HANDLE_HIT_SLOP = { left: 10, right: 10, top: 6, bottom: 6 };
const EMPTY_SNAP_TARGETS: number[] = [];

function findSnapWorklet(
  candidateMs: number,
  targets: number[],
  thresholdMs: number,
): number {
  'worklet';
  let best = -1;
  let bestDist = thresholdMs + 1;
  for (let i = 0; i < targets.length; i += 1) {
    const t = targets[i]!;
    const dist = Math.abs(candidateMs - t);
    if (dist <= thresholdMs && dist < bestDist) {
      bestDist = dist;
      best = t;
    }
  }
  return best;
}

function TimelineClipBlockBase({
  clip,
  pixelsPerSecond,
  leadingInset,
  isSelected,
  isLocked = false,
  snapEnabled = true,
  snapTargetsMs = EMPTY_SNAP_TARGETS,
  maxTimelineEndMs = 0,
  trackKind,
  onSelect,
  onLongPress,
  onInlineTrim,
  onRepositionClip,
  onGestureLockChange,
  onLiveAdjustChange,
}: TimelineClipBlockProps) {
  const baseLeft =
    leadingInset + (clip.timelineStartMs / 1000) * pixelsPerSecond;
  const rawWidth = (clip.timelineDurationMs / 1000) * pixelsPerSecond;
  const maxRightPx =
    maxTimelineEndMs > 0
      ? leadingInset + (maxTimelineEndMs / 1000) * pixelsPerSecond
      : Number.POSITIVE_INFINITY;
  const maxAllowedWidth = Math.max(16, maxRightPx - baseLeft);
  const baseWidth = Math.min(
    maxAllowedWidth,
    Math.max(MIN_CLIP_WIDTH_PX, rawWidth),
  );
  const effectiveMinWidthPx = Math.min(MIN_CLIP_WIDTH_PX, baseWidth);

  // UI-thread Reanimated SharedValues for silky 60fps dragging, resizing & magnetic snapping
  const dragOffsetX = useSharedValue(0);
  const trimLeftPx = useSharedValue(0);
  const trimRightPx = useSharedValue(0);
  const isInteracting = useSharedValue(0);
  const baseWidthSV = useSharedValue(baseWidth);
  const ppsSV = useSharedValue(Math.max(1, pixelsPerSecond));
  const clipStartMsSV = useSharedValue(clip.timelineStartMs);
  const clipDurationMsSV = useSharedValue(clip.timelineDurationMs);
  const minMoveDxSV = useSharedValue(
    -(clip.timelineStartMs / 1000) * pixelsPerSecond,
  );
  const snapEnabledSV = useSharedValue(snapEnabled);
  const snapTargetsSV = useSharedValue<number[]>(snapTargetsMs);
  const maxTimelineEndMsSV = useSharedValue(maxTimelineEndMs);
  const lastSnappedSV = useSharedValue(-1);
  const lastLiveEmitMsSV = useSharedValue(-1);

  useEffect(() => {
    baseWidthSV.value = baseWidth;
    ppsSV.value = Math.max(1, pixelsPerSecond);
    clipStartMsSV.value = clip.timelineStartMs;
    clipDurationMsSV.value = clip.timelineDurationMs;
    minMoveDxSV.value = -(clip.timelineStartMs / 1000) * pixelsPerSecond;
    snapEnabledSV.value = snapEnabled;
    snapTargetsSV.value = snapTargetsMs;
    maxTimelineEndMsSV.value = maxTimelineEndMs;
    dragOffsetX.value = 0;
    trimLeftPx.value = 0;
    trimRightPx.value = 0;
    isInteracting.value = 0;
  }, [
    baseLeft,
    baseWidth,
    baseWidthSV,
    clip.timelineDurationMs,
    clip.timelineStartMs,
    clipDurationMsSV,
    clipStartMsSV,
    dragOffsetX,
    isInteracting,
    maxTimelineEndMs,
    maxTimelineEndMsSV,
    minMoveDxSV,
    pixelsPerSecond,
    ppsSV,
    snapEnabled,
    snapEnabledSV,
    snapTargetsMs,
    snapTargetsSV,
    trimLeftPx,
    trimRightPx,
  ]);

  const animatedBlockStyle = useAnimatedStyle(() => {
    const nextWidth = Math.max(
      effectiveMinWidthPx,
      baseWidthSV.value - trimLeftPx.value + trimRightPx.value,
    );
    return {
      width: nextWidth,
      zIndex: isInteracting.value > 0 ? 15 : isSelected ? 6 : 2,
      transform: [{ translateX: dragOffsetX.value + trimLeftPx.value }],
    };
  });

  const frameCount =
    trackKind === 'video' || trackKind === 'overlay'
      ? Math.min(16, Math.max(1, Math.ceil(baseWidth / FRAME_TILE_WIDTH)))
      : 0;

  const filmstripFrames = useClipFilmstrip(
    clip.mediaSourceUri,
    clip.sourceStartMs,
    clip.sourceEndMs,
    frameCount,
    (trackKind === 'video' || trackKind === 'overlay') &&
      clip.type === 'video' &&
      Boolean(clip.mediaSourceUri),
  );

  const audioPeaks = useAudioWaveform(
    clip.mediaSourceUri,
    trackKind === 'audio' && Boolean(clip.mediaSourceUri),
  );

  const handleLock = useCallback(
    (locked: boolean) => {
      onGestureLockChange?.(locked);
      if (locked) {
        triggerHapticImpact();
      } else {
        onLiveAdjustChange?.(null);
      }
    },
    [onGestureLockChange, onLiveAdjustChange],
  );

  const emitSnapHaptic = useCallback(() => {
    triggerHapticTick(30);
  }, []);

  const emitLiveAdjust = useCallback(
    (
      mode: 'move' | 'trimStart' | 'trimEnd',
      startMs: number,
      durationMs: number,
      snappedMs: number,
    ) => {
      onLiveAdjustChange?.({
        clipId: clip.id,
        trackKind,
        mode,
        startMs: Math.max(0, Math.round(startMs)),
        durationMs: Math.max(400, Math.round(durationMs)),
        snappedMs: snappedMs >= 0 ? Math.round(snappedMs) : null,
      });
    },
    [clip.id, onLiveAdjustChange, trackKind],
  );

  const commitInlineTrim = useCallback(
    (edge: 'start' | 'end', px: number) => {
      onGestureLockChange?.(false);
      onLiveAdjustChange?.(null);
      if (Math.abs(px) >= 3) {
        const deltaMs = Math.round((px / Math.max(1, pixelsPerSecond)) * 1000);
        triggerHapticImpact();
        onInlineTrim?.(clip.id, edge, deltaMs);
      }
    },
    [clip.id, onGestureLockChange, onInlineTrim, onLiveAdjustChange, pixelsPerSecond],
  );

  const commitReposition = useCallback(
    (px: number) => {
      onGestureLockChange?.(false);
      onLiveAdjustChange?.(null);
      if (Math.abs(px) >= 3) {
        const deltaMs = Math.round((px / Math.max(1, pixelsPerSecond)) * 1000);
        const nextStart = Math.max(0, clip.timelineStartMs + deltaMs);
        triggerHapticImpact();
        onRepositionClip?.(clip.id, nextStart);
      }
    },
    [
      clip.id,
      clip.timelineStartMs,
      onGestureLockChange,
      onLiveAdjustChange,
      onRepositionClip,
      pixelsPerSecond,
    ],
  );

  const canResize = Boolean(isSelected && !isLocked && onInlineTrim);
  const canReposition = Boolean(isSelected && !isLocked && onRepositionClip);

  const leftTrimGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canResize)
        .minPointers(1)
        .maxPointers(1)
        .activeOffsetX([-2, 2])
        .onStart(() => {
          'worklet';
          trimLeftPx.value = 0;
          isInteracting.value = 1;
          lastSnappedSV.value = -1;
          lastLiveEmitMsSV.value = -1;
          scheduleOnRN(handleLock, true);
        })
        .onUpdate(event => {
          'worklet';
          const pps = ppsSV.value;
          const minShift = -(clipStartMsSV.value / 1000) * pps;
          const maxShift = Math.max(0, baseWidthSV.value - MIN_CLIP_WIDTH_PX);
          let px = Math.max(minShift, Math.min(maxShift, event.translationX));
          let snappedMs = -1;

          if (snapEnabledSV.value) {
            const thresholdMs = (SNAP_THRESHOLD_PX / pps) * 1000;
            const rawStartMs = clipStartMsSV.value + (px / pps) * 1000;
            const snap = findSnapWorklet(
              rawStartMs,
              snapTargetsSV.value,
              thresholdMs,
            );
            if (snap >= 0) {
              const snapPx = ((snap - clipStartMsSV.value) / 1000) * pps;
              if (snapPx >= minShift && snapPx <= maxShift) {
                px = snapPx;
                snappedMs = snap;
              }
            }
          }

          trimLeftPx.value = px;
          if (snappedMs >= 0 && snappedMs !== lastSnappedSV.value) {
            lastSnappedSV.value = snappedMs;
            scheduleOnRN(emitSnapHaptic);
          } else if (snappedMs < 0) {
            lastSnappedSV.value = -1;
          }

          const deltaMs = (px / pps) * 1000;
          const nextStartMs = Math.max(0, clipStartMsSV.value + deltaMs);
          const nextDurationMs = Math.max(400, clipDurationMsSV.value - deltaMs);
          if (Math.abs(nextStartMs - lastLiveEmitMsSV.value) >= 25 || snappedMs >= 0) {
            lastLiveEmitMsSV.value = nextStartMs;
            scheduleOnRN(
              emitLiveAdjust,
              'trimStart',
              nextStartMs,
              nextDurationMs,
              snappedMs,
            );
          }
        })
        .onFinalize(() => {
          'worklet';
          const px = trimLeftPx.value;
          trimLeftPx.value = 0;
          isInteracting.value = 0;
          scheduleOnRN(commitInlineTrim, 'start', px);
        }),
    [
      baseWidthSV,
      canResize,
      clipDurationMsSV,
      clipStartMsSV,
      commitInlineTrim,
      emitLiveAdjust,
      emitSnapHaptic,
      handleLock,
      isInteracting,
      lastLiveEmitMsSV,
      lastSnappedSV,
      ppsSV,
      snapEnabledSV,
      snapTargetsSV,
      trimLeftPx,
    ],
  );

  const rightTrimGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canResize)
        .minPointers(1)
        .maxPointers(1)
        .activeOffsetX([-2, 2])
        .onStart(() => {
          'worklet';
          trimRightPx.value = 0;
          isInteracting.value = 1;
          lastSnappedSV.value = -1;
          lastLiveEmitMsSV.value = -1;
          scheduleOnRN(handleLock, true);
        })
        .onUpdate(event => {
          'worklet';
          const pps = ppsSV.value;
          const minShift = -(baseWidthSV.value - MIN_CLIP_WIDTH_PX);
          const baseEndMs = clipStartMsSV.value + clipDurationMsSV.value;
          const maxBoundMs = maxTimelineEndMsSV.value;
          const maxShift =
            maxBoundMs > 0
              ? Math.max(minShift, ((maxBoundMs - baseEndMs) / 1000) * pps)
              : 480;
          let px = Math.max(minShift, Math.min(maxShift, event.translationX));
          let snappedMs = -1;

          if (snapEnabledSV.value) {
            const thresholdMs = (SNAP_THRESHOLD_PX / pps) * 1000;
            const rawEndMs = baseEndMs + (px / pps) * 1000;
            const snap = findSnapWorklet(
              rawEndMs,
              snapTargetsSV.value,
              thresholdMs,
            );
            if (snap >= 0) {
              const snapPx = ((snap - baseEndMs) / 1000) * pps;
              if (snapPx >= minShift && snapPx <= maxShift) {
                px = snapPx;
                snappedMs = snap;
              }
            }
          }

          trimRightPx.value = px;
          if (snappedMs >= 0 && snappedMs !== lastSnappedSV.value) {
            lastSnappedSV.value = snappedMs;
            scheduleOnRN(emitSnapHaptic);
          } else if (snappedMs < 0) {
            lastSnappedSV.value = -1;
          }

          const deltaMs = (px / pps) * 1000;
          const nextDurationMs = Math.max(400, clipDurationMsSV.value + deltaMs);
          if (Math.abs(nextDurationMs - lastLiveEmitMsSV.value) >= 25 || snappedMs >= 0) {
            lastLiveEmitMsSV.value = nextDurationMs;
            scheduleOnRN(
              emitLiveAdjust,
              'trimEnd',
              clipStartMsSV.value,
              nextDurationMs,
              snappedMs,
            );
          }
        })
        .onFinalize(() => {
          'worklet';
          const px = trimRightPx.value;
          trimRightPx.value = 0;
          isInteracting.value = 0;
          scheduleOnRN(commitInlineTrim, 'end', px);
        }),
    [
      baseWidthSV,
      canResize,
      clipDurationMsSV,
      clipStartMsSV,
      commitInlineTrim,
      emitLiveAdjust,
      emitSnapHaptic,
      handleLock,
      isInteracting,
      lastLiveEmitMsSV,
      lastSnappedSV,
      maxTimelineEndMsSV,
      ppsSV,
      snapEnabledSV,
      snapTargetsSV,
      trimRightPx,
    ],
  );

  const buildMoveGesture = useCallback(
    () =>
      Gesture.Pan()
        .enabled(canReposition)
        .minPointers(1)
        .maxPointers(1)
        .activeOffsetX([-4, 4])
        .onStart(() => {
          'worklet';
          dragOffsetX.value = 0;
          isInteracting.value = 1;
          lastSnappedSV.value = -1;
          lastLiveEmitMsSV.value = -1;
          scheduleOnRN(handleLock, true);
        })
        .onUpdate(event => {
          'worklet';
          const pps = ppsSV.value;
          const maxBoundMs = maxTimelineEndMsSV.value;
          const maxMoveDx =
            maxBoundMs > 0
              ? Math.max(
                  minMoveDxSV.value,
                  ((maxBoundMs -
                    (clipStartMsSV.value + clipDurationMsSV.value)) /
                    1000) *
                    pps,
                )
              : Number.POSITIVE_INFINITY;
          let px = Math.min(
            maxMoveDx,
            Math.max(minMoveDxSV.value, event.translationX),
          );
          let snappedMs = -1;

          if (snapEnabledSV.value) {
            const thresholdMs = (SNAP_THRESHOLD_PX / pps) * 1000;
            const rawStartMs = clipStartMsSV.value + (px / pps) * 1000;
            const snapStart = findSnapWorklet(
              rawStartMs,
              snapTargetsSV.value,
              thresholdMs,
            );
            if (snapStart >= 0) {
              px = Math.min(
                maxMoveDx,
                Math.max(
                  minMoveDxSV.value,
                  ((snapStart - clipStartMsSV.value) / 1000) * pps,
                ),
              );
              snappedMs = snapStart;
            } else {
              const rawEndMs = rawStartMs + clipDurationMsSV.value;
              const snapEnd = findSnapWorklet(
                rawEndMs,
                snapTargetsSV.value,
                thresholdMs,
              );
              if (snapEnd >= 0) {
                const targetStart = Math.max(0, snapEnd - clipDurationMsSV.value);
                px = Math.min(
                  maxMoveDx,
                  Math.max(
                    minMoveDxSV.value,
                    ((targetStart - clipStartMsSV.value) / 1000) * pps,
                  ),
                );
                snappedMs = snapEnd;
              }
            }
          }

          dragOffsetX.value = px;
          if (snappedMs >= 0 && snappedMs !== lastSnappedSV.value) {
            lastSnappedSV.value = snappedMs;
            scheduleOnRN(emitSnapHaptic);
          } else if (snappedMs < 0) {
            lastSnappedSV.value = -1;
          }

          const nextStartMs = Math.max(
            0,
            clipStartMsSV.value + (px / pps) * 1000,
          );
          if (Math.abs(nextStartMs - lastLiveEmitMsSV.value) >= 25 || snappedMs >= 0) {
            lastLiveEmitMsSV.value = nextStartMs;
            scheduleOnRN(
              emitLiveAdjust,
              'move',
              nextStartMs,
              clipDurationMsSV.value,
              snappedMs,
            );
          }
        })
        .onFinalize(() => {
          'worklet';
          const px = dragOffsetX.value;
          dragOffsetX.value = 0;
          isInteracting.value = 0;
          scheduleOnRN(commitReposition, px);
        }),
    [
      canReposition,
      clipDurationMsSV,
      clipStartMsSV,
      commitReposition,
      dragOffsetX,
      emitLiveAdjust,
      emitSnapHaptic,
      handleLock,
      isInteracting,
      lastLiveEmitMsSV,
      lastSnappedSV,
      maxTimelineEndMsSV,
      minMoveDxSV,
      ppsSV,
      snapEnabledSV,
      snapTargetsSV,
    ],
  );

  // Each GestureDetector MUST receive its own distinct Gesture instance to prevent
  // Worklets from throwing on handlerTag mutation of an already-workletized gesture.
  const moveClipGesture = useMemo(() => buildMoveGesture(), [buildMoveGesture]);
  const movePillGesture = useMemo(() => buildMoveGesture(), [buildMoveGesture]);

  const renderResizeHandles = () =>
    canResize ? (
      <>
        <GestureDetector gesture={leftTrimGesture}>
          <View
            testID={`timeline-trim-left-${clip.id}`}
            hitSlop={HANDLE_HIT_SLOP}
            style={[styles.trimHandle, styles.trimHandleLeft]}>
            <StudioGradient preset="ochre" direction="vertical" />
            <View style={styles.trimGripPair}>
              <View style={styles.trimGrip} />
              <View style={styles.trimGrip} />
            </View>
          </View>
        </GestureDetector>
        <GestureDetector gesture={rightTrimGesture}>
          <View
            testID={`timeline-trim-right-${clip.id}`}
            hitSlop={HANDLE_HIT_SLOP}
            style={[styles.trimHandle, styles.trimHandleRight]}>
            <StudioGradient preset="ochre" direction="vertical" />
            <View style={styles.trimGripPair}>
              <View style={styles.trimGrip} />
              <View style={styles.trimGrip} />
            </View>
          </View>
        </GestureDetector>
      </>
    ) : null;

  const renderMovePill = () =>
    canReposition ? (
      <GestureDetector gesture={movePillGesture}>
        <View
          testID={`timeline-move-handle-${clip.id}`}
          hitSlop={HANDLE_HIT_SLOP}
          style={styles.dragTopPill}>
          <View style={styles.dragDot} />
          <View style={styles.dragDot} />
          <View style={styles.dragDot} />
        </View>
      </GestureDetector>
    ) : null;

  if (trackKind === 'audio') {
    const waveInset = canResize ? 30 : 10;
    const clipHeight = 30;
    const safeDur = Math.max(1, clip.timelineDurationMs);
    const fadeInPx =
      clip.fadeInMs > 0
        ? Math.min(baseWidth * 0.45, (clip.fadeInMs / safeDur) * baseWidth)
        : 0;
    const fadeOutPx =
      clip.fadeOutMs > 0
        ? Math.min(baseWidth * 0.45, (clip.fadeOutMs / safeDur) * baseWidth)
        : 0;
    const showAudioMeta = baseWidth >= 104;

    return (
      <Animated.View
        style={[
          styles.audioClip,
          { left: baseLeft },
          animatedBlockStyle,
          isSelected && styles.selectedBorder,
        ]}>
        <StudioGradient preset="audioClip" direction="horizontal" />
        <View pointerEvents="none" style={styles.audioTopBar} />
        {fadeInPx > 1 || fadeOutPx > 1 ? (
          <Svg
            pointerEvents="none"
            width={Math.max(1, Math.round(baseWidth))}
            height={clipHeight}
            style={StyleSheet.absoluteFill}>
            {fadeInPx > 1 ? (
              <Polygon
                points={`0,0 ${fadeInPx.toFixed(1)},0 0,${clipHeight}`}
                fill={colors.ochre}
                fillOpacity={0.28}
              />
            ) : null}
            {fadeOutPx > 1 ? (
              <Polygon
                points={`${(baseWidth - fadeOutPx).toFixed(1)},0 ${baseWidth.toFixed(1)},0 ${baseWidth.toFixed(1)},${clipHeight}`}
                fill={colors.ochre}
                fillOpacity={0.28}
              />
            ) : null}
          </Svg>
        ) : null}
        <GestureDetector gesture={moveClipGesture}>
          <Pressable
            testID={`timeline-clip-${clip.id}`}
            onPress={() => onSelect(clip.id)}
            onLongPress={() => {
              triggerHapticImpact();
              onLongPress?.(clip.id);
            }}
            delayLongPress={320}
            style={styles.audioPressFill}>
            <View style={styles.audioWaveWrap} pointerEvents="none">
              <AudioWaveformBar
                seedKey={clip.id}
                width={Math.max(20, baseWidth - waveInset)}
                height={16}
                muted={clip.isMuted}
                peaks={audioPeaks}
              />
            </View>
            {clip.beatMarkersMs && clip.beatMarkersMs.length > 0 ? (
              <View
                testID={`timeline-beat-markers-${clip.id}`}
                pointerEvents="none"
                style={styles.beatMarkersRow}>
                {clip.beatMarkersMs.map(beatMs => {
                  const ratio = Math.max(0, Math.min(1, beatMs / safeDur));
                  return (
                    <View
                      key={beatMs}
                      style={[
                        styles.beatDiamond,
                        { left: Math.round(ratio * baseWidth) - 2.5 },
                      ]}
                    />
                  );
                })}
              </View>
            ) : null}
            <View
              pointerEvents="none"
              style={[
                styles.audioHeaderRow,
                canResize && styles.audioHeaderRowInset,
              ]}>
              <View style={styles.audioLabelPill}>
                <AppIcon
                  name={clip.isMuted ? 'volumeMute' : 'audio'}
                  size={8.5}
                  color={clip.isMuted ? colors.danger : colors.tertiary}
                />
                <Text numberOfLines={1} style={styles.audioLabel}>
                  {clip.displayName}
                </Text>
              </View>
              {showAudioMeta ? (
                <Text style={styles.audioDurationTag}>
                  {clip.isMuted
                    ? 'MUTE'
                    : `${Math.round(clip.volume * 100)}%`}
                </Text>
              ) : null}
            </View>
          </Pressable>
        </GestureDetector>
        {renderMovePill()}
        {renderResizeHandles()}
      </Animated.View>
    );
  }

  if (trackKind === 'text') {
    const showTextDur = baseWidth >= 104;
    return (
      <Animated.View
        style={[
          styles.textClip,
          { left: baseLeft },
          animatedBlockStyle,
          isSelected && styles.selectedBorder,
        ]}>
        <StudioGradient preset="textClip" direction="horizontal" />
        <View pointerEvents="none" style={styles.textLeftAccent} />
        <GestureDetector gesture={moveClipGesture}>
          <Pressable
            testID={`timeline-clip-${clip.id}`}
            onPress={() => onSelect(clip.id)}
            onLongPress={() => {
              triggerHapticImpact();
              onLongPress?.(clip.id);
            }}
            delayLongPress={320}
            style={[
              styles.textPressFill,
              canResize && styles.textPressFillInset,
            ]}>
            <View style={styles.textIconDot}>
              <AppIcon name="text" size={9} color={colors.primary} />
            </View>
            <Text numberOfLines={1} style={styles.textClipLabel}>
              {clip.textStyle?.content ?? clip.displayName}
            </Text>
            {showTextDur ? (
              <Text style={styles.textDurationTag}>
                {formatDuration(clip.timelineDurationMs)}
              </Text>
            ) : null}
          </Pressable>
        </GestureDetector>
        {renderMovePill()}
        {renderResizeHandles()}
      </Animated.View>
    );
  }

  const isOverlay = trackKind === 'overlay';
  const showDurationTag = !isOverlay && baseWidth >= 104;

  return (
    <Animated.View
      style={[
        isOverlay ? styles.overlayClip : styles.videoClip,
        { left: baseLeft },
        animatedBlockStyle,
        isSelected && styles.selectedBorder,
      ]}>
      {isOverlay ? (
        <StudioGradient preset="overlayClip" direction="horizontal" />
      ) : null}
      <GestureDetector gesture={moveClipGesture}>
        <Pressable
          testID={`timeline-clip-${clip.id}`}
          onPress={() => onSelect(clip.id)}
          onLongPress={() => {
            triggerHapticImpact();
            onLongPress?.(clip.id);
          }}
          delayLongPress={320}
          style={styles.clipPressFill}>
          {/* Multi-frame filmstrip thumbnails or animated SkeletonShimmer while decoding */}
          {filmstripFrames.length > 0 || clip.thumbnailUri ? (
            <View
              style={[StyleSheet.absoluteFill, styles.filmstripRow]}
              pointerEvents="none">
              {Array.from({ length: frameCount }).map((_, idx) => {
                const mappedIdx =
                  filmstripFrames.length > 0
                    ? Math.min(
                        filmstripFrames.length - 1,
                        Math.floor(
                          (idx / Math.max(1, frameCount)) *
                            filmstripFrames.length,
                        ),
                      )
                    : -1;
                const frameUri =
                  (mappedIdx >= 0 ? filmstripFrames[mappedIdx] : undefined) ??
                  clip.thumbnailUri ??
                  undefined;
                return (
                  <Image
                    key={idx}
                    source={{ uri: frameUri }}
                    style={styles.frameThumb}
                    resizeMode="cover"
                  />
                );
              })}
            </View>
          ) : clip.type === 'video' && Boolean(clip.mediaSourceUri) ? (
            <SkeletonShimmer style={StyleSheet.absoluteFill} />
          ) : (
            <View
              style={[StyleSheet.absoluteFill, styles.clipTintFill]}
              pointerEvents="none"
            />
          )}

          {/* Warm Ochre Keyframe Diamond Markers (cleanly above footer band so zero overlap) */}
          {clip.keyframes.length > 0 && clip.timelineDurationMs > 0 ? (
            <View
              pointerEvents="none"
              style={isOverlay ? styles.keyframeRowOverlay : styles.keyframeRow}>
              {clip.keyframes.map(kf => {
                const pct = Math.max(
                  5,
                  Math.min(93, (kf.timeMs / clip.timelineDurationMs) * 100),
                );
                return (
                  <View
                    key={kf.id}
                    style={[styles.keyframeDiamond, { left: `${pct}%` }]}
                  />
                );
              })}
            </View>
          ) : null}

          {/* Clean Bottom Editorial Scrim Band with Clip Title, Duration & Status Badges */}
          <View
            style={[
              isOverlay ? styles.overlayFooterRow : styles.clipFooterScrim,
              canResize && styles.clipFooterInset,
            ]}
            pointerEvents="none">
            <View style={styles.clipTitleWrap}>
              {isOverlay ? (
                <AppIcon name="layers" size={9} color="#FFFFFF" />
              ) : null}
              <Text numberOfLines={1} style={styles.clipName}>
                {clip.displayName}
              </Text>
            </View>

            <View style={styles.clipBadgeCluster}>
              {showDurationTag ? (
                <Text style={styles.clipDurationText}>
                  {formatDuration(clip.timelineDurationMs)}
                </Text>
              ) : null}
              {clip.isMuted && !isOverlay ? (
                <View
                  testID={`timeline-clip-muted-${clip.id}`}
                  style={styles.mutedBadge}>
                  <AppIcon name="volumeMute" size={8.5} color="#FFFFFF" />
                </View>
              ) : null}
              {clip.playbackSpeed !== 1 ? (
                <View style={styles.speedPill}>
                  <StudioGradient preset="accent" direction="horizontal" />
                  <Text style={styles.speedText}>{clip.playbackSpeed}x</Text>
                </View>
              ) : null}
              {clip.isReversed ? (
                <View style={styles.metaBadge}>
                  <Text style={styles.speedText}>REV</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      </GestureDetector>
      {renderMovePill()}
      {renderResizeHandles()}
    </Animated.View>
  );
}

export const TimelineClipBlock = React.memo(TimelineClipBlockBase);

const styles = StyleSheet.create({
  clipPressFill: {
    flex: 1,
  },
  audioPressFill: {
    flex: 1,
    paddingHorizontal: 5,
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  textPressFill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 8,
    paddingRight: 7,
  },
  textPressFillInset: {
    paddingLeft: 18,
    paddingRight: 18,
  },
  videoClip: {
    position: 'absolute',
    top: 4,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.canvasSurface,
    borderWidth: 1.25,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  overlayClip: {
    position: 'absolute',
    top: 3,
    height: 26,
    borderRadius: radii.xs,
    backgroundColor: colors.trackOverlay,
    borderWidth: 1.2,
    borderColor: colors.outlineVariant,
    overflow: 'hidden',
  },
  audioClip: {
    position: 'absolute',
    top: 4,
    height: 30,
    borderRadius: radii.xs,
    backgroundColor: colors.trackAudio,
    borderWidth: 1.2,
    borderColor: colors.trackAudioBorder,
    overflow: 'hidden',
  },
  audioTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.ochre,
    opacity: 0.72,
  },
  audioWaveWrap: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  audioHeaderRow: {
    position: 'absolute',
    top: 3,
    left: 5,
    right: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  audioHeaderRowInset: {
    left: 17,
    right: 17,
  },
  audioLabelPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(254, 243, 226, 0.9)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: colors.ochreBorder,
  },
  audioLabel: {
    flexShrink: 1,
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: colors.tertiary,
  },
  audioDurationTag: {
    ...typography.mono,
    fontSize: 8,
    fontWeight: '700',
    color: colors.tertiary,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    paddingHorizontal: 4,
    paddingVertical: 0.5,
    borderRadius: 3,
  },
  textClip: {
    position: 'absolute',
    top: 3,
    height: 24,
    borderRadius: radii.xs,
    backgroundColor: colors.trackText,
    borderWidth: 1.2,
    borderColor: colors.trackTextBorder,
    overflow: 'hidden',
  },
  textLeftAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: colors.primary,
  },
  textIconDot: {
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 92, 85, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textClipLabel: {
    flex: 1,
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.onSecondaryContainer,
  },
  textDurationTag: {
    ...typography.mono,
    fontSize: 8,
    fontWeight: '600',
    color: colors.primary,
  },
  selectedBorder: {
    borderColor: colors.ochre,
    borderWidth: 2,
    ...shadows.card,
  },
  filmstripRow: {
    flexDirection: 'row',
    opacity: 0.94,
  },
  frameThumb: {
    flex: 1,
    height: '100%',
    borderRightWidth: 0.5,
    borderRightColor: 'rgba(20, 24, 23, 0.4)',
  },
  clipTintFill: {
    backgroundColor: colors.secondary,
    opacity: 0.35,
  },
  clipFooterScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 16,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(17, 20, 19, 0.62)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  overlayFooterRow: {
    position: 'absolute',
    left: 5,
    right: 5,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  clipFooterInset: {
    paddingLeft: 17,
    paddingRight: 17,
  },
  clipTitleWrap: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  clipBadgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  clipName: {
    flexShrink: 1,
    ...typography.caption,
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  clipDurationText: {
    ...typography.mono,
    fontSize: 8,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.82)',
  },
  speedPill: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    overflow: 'hidden',
  },
  speedText: {
    ...typography.mono,
    fontSize: 8,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  trimHandle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 14,
    backgroundColor: colors.ochre,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
    overflow: 'hidden',
  },
  trimHandleLeft: {
    left: 0,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.45)',
  },
  trimHandleRight: {
    right: 0,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.45)',
  },
  trimGripPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  trimGrip: {
    width: 1.75,
    height: 13,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
  },
  dragTopPill: {
    position: 'absolute',
    top: 2,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0, 92, 85, 0.88)',
    borderWidth: 0.75,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    zIndex: 7,
  },
  dragDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: '#FFFFFF',
  },
  metaBadge: {
    backgroundColor: colors.ochre,
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 0.5,
  },
  mutedBadge: {
    backgroundColor: colors.danger,
    borderRadius: 3,
    paddingHorizontal: 3.5,
    paddingVertical: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyframeRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 13,
    height: 10,
  },
  keyframeRowOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 2,
    height: 9,
  },
  keyframeDiamond: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 1,
    backgroundColor: colors.ochre,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  beatMarkersRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 1,
    height: 6,
    overflow: 'hidden',
  },
  beatDiamond: {
    position: 'absolute',
    bottom: 1,
    width: 4.5,
    height: 4.5,
    backgroundColor: colors.ochre,
    transform: [{ rotate: '45deg' }],
    borderWidth: 0.75,
    borderColor: '#FFFFFF',
  },
});
