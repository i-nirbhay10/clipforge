import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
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
import { StudioGradient } from '../../../components';
import { useClipFilmstrip } from '../../media';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import { formatTimecode, triggerHapticImpact, triggerHapticTick } from '../../../utils';

export type TrimDragEdge = 'start' | 'end' | 'playhead' | null;

interface PrecisionTrimTimelineProps {
  clip: TimelineClip;
  allVideoClips: TimelineClip[];
  maxSourceMs: number;
  trimStartMs: number;
  trimEndMs: number;
  playheadSourceMs: number;
  activeDragEdge: TrimDragEdge;
  onChangeDragEdge: (edge: TrimDragEdge) => void;
  onChangeTrimRange: (nextStartMs: number, nextEndMs: number) => void;
  onScrubSourceMs: (nextSourceMs: number) => void;
  onSelectClip: (clipId: string) => void;
}

const HANDLE_WIDTH = 22;
const MIN_TRIM_SPAN_MS = 400;
const FRAME_COUNT = 7;
const CALLBACK_THROTTLE_MS = 45;
const HANDLE_HIT_SLOP = { left: 10, right: 10, top: 8, bottom: 8 };

export const PrecisionTrimTimeline = React.memo(function PrecisionTrimTimelineImpl({
  clip,
  allVideoClips,
  maxSourceMs,
  trimStartMs,
  trimEndMs,
  playheadSourceMs,
  activeDragEdge,
  onChangeDragEdge,
  onChangeTrimRange,
  onScrubSourceMs,
  onSelectClip,
}: PrecisionTrimTimelineProps) {
  const [stripWidth, setStripWidth] = useState(320);

  const safeMaxMs = Math.max(MIN_TRIM_SPAN_MS, maxSourceMs);
  const usableWidth = Math.max(80, stripWidth - HANDLE_WIDTH * 2);
  const filmstripFrames = useClipFilmstrip(
    clip.mediaSourceUri,
    0,
    safeMaxMs,
    FRAME_COUNT,
    clip.type === 'video' && Boolean(clip.mediaSourceUri),
  );

  const propStartPx = (trimStartMs / safeMaxMs) * usableWidth;
  const propEndPx = (trimEndMs / safeMaxMs) * usableWidth;
  const propPlayheadPx =
    (Math.max(0, Math.min(safeMaxMs, playheadSourceMs)) / safeMaxMs) *
    usableWidth;

  // UI-thread Reanimated SharedValues for zero-lag 60fps handle & scrubber tracking
  const startPxSV = useSharedValue(propStartPx);
  const endPxSV = useSharedValue(propEndPx);
  const playheadPxSV = useSharedValue(propPlayheadPx);
  const usableWidthSV = useSharedValue(usableWidth);
  const safeMaxMsSV = useSharedValue(safeMaxMs);
  const startMsSV = useSharedValue(trimStartMs);
  const endMsSV = useSharedValue(trimEndMs);
  const dragOriginMsSV = useSharedValue(0);
  const lastEmitMsSV = useSharedValue(-1);
  const isDraggingRef = useRef<TrimDragEdge>(null);

  useEffect(() => {
    usableWidthSV.value = usableWidth;
    safeMaxMsSV.value = safeMaxMs;
    startMsSV.value = trimStartMs;
    endMsSV.value = trimEndMs;
    if (isDraggingRef.current !== 'start') {
      startPxSV.value = propStartPx;
    }
    if (isDraggingRef.current !== 'end') {
      endPxSV.value = propEndPx;
    }
    if (isDraggingRef.current === null) {
      playheadPxSV.value = propPlayheadPx;
    }
  }, [
    endMsSV,
    endPxSV,
    playheadPxSV,
    propEndPx,
    propPlayheadPx,
    propStartPx,
    safeMaxMs,
    safeMaxMsSV,
    startMsSV,
    startPxSV,
    trimEndMs,
    trimStartMs,
    usableWidth,
    usableWidthSV,
  ]);

  const startHandleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: startPxSV.value }],
  }));

  const endHandleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: HANDLE_WIDTH + endPxSV.value }],
  }));

  const selectedRegionAnimStyle = useAnimatedStyle(() => ({
    width: Math.max(24, endPxSV.value - startPxSV.value),
    transform: [{ translateX: HANDLE_WIDTH + startPxSV.value }],
  }));

  const dimMaskLeftAnimStyle = useAnimatedStyle(() => ({
    width: Math.max(0, HANDLE_WIDTH + startPxSV.value),
  }));

  const dimMaskRightAnimStyle = useAnimatedStyle(() => ({
    left: HANDLE_WIDTH + endPxSV.value,
  }));

  const playheadAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: HANDLE_WIDTH + playheadPxSV.value - 1 }],
  }));

  // Latest values stored in refs so PanResponders always read fresh state
  const stateRef = useRef({
    trimStartMs,
    trimEndMs,
    safeMaxMs,
    usableWidth,
    playheadSourceMs,
  });
  stateRef.current = {
    trimStartMs,
    trimEndMs,
    safeMaxMs,
    usableWidth,
    playheadSourceMs,
  };

  const lastMoveAtRef = useRef(0);

  const handleDragEdgeStart = useCallback(
    (edge: TrimDragEdge) => {
      isDraggingRef.current = edge;
      lastMoveAtRef.current = 0;
      triggerHapticImpact();
      onChangeDragEdge(edge);
    },
    [onChangeDragEdge],
  );

  const handleStartTrimUpdate = useCallback(
    (nextStart: number, force = false) => {
      const now = Date.now();
      if (!force && now - lastMoveAtRef.current < CALLBACK_THROTTLE_MS) {
        return;
      }
      lastMoveAtRef.current = now;
      onChangeTrimRange(nextStart, stateRef.current.trimEndMs);
      onScrubSourceMs(nextStart);
    },
    [onChangeTrimRange, onScrubSourceMs],
  );

  const handleEndTrimUpdate = useCallback(
    (nextEnd: number, force = false) => {
      const now = Date.now();
      if (!force && now - lastMoveAtRef.current < CALLBACK_THROTTLE_MS) {
        return;
      }
      lastMoveAtRef.current = now;
      onChangeTrimRange(stateRef.current.trimStartMs, nextEnd);
      onScrubSourceMs(nextEnd);
    },
    [onChangeTrimRange, onScrubSourceMs],
  );

  const handlePlayheadScrubUpdate = useCallback(
    (nextMs: number, force = false) => {
      const now = Date.now();
      if (!force && now - lastMoveAtRef.current < CALLBACK_THROTTLE_MS) {
        return;
      }
      lastMoveAtRef.current = now;
      onScrubSourceMs(nextMs);
    },
    [onScrubSourceMs],
  );

  const handleDragEnd = useCallback(
    (edge: TrimDragEdge, finalMs: number) => {
      isDraggingRef.current = null;
      if (edge === 'start') {
        handleStartTrimUpdate(finalMs, true);
      } else if (edge === 'end') {
        handleEndTrimUpdate(finalMs, true);
      } else if (edge === 'playhead') {
        handlePlayheadScrubUpdate(finalMs, true);
      }
      triggerHapticTick(30);
      onChangeDragEdge(null);
    },
    [
      handleEndTrimUpdate,
      handlePlayheadScrubUpdate,
      handleStartTrimUpdate,
      onChangeDragEdge,
    ],
  );

  const startHandleGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          dragOriginMsSV.value = startMsSV.value;
          lastEmitMsSV.value = startMsSV.value;
          scheduleOnRN(handleDragEdgeStart, 'start');
        })
        .onUpdate(event => {
          'worklet';
          const widthPx = Math.max(40, usableWidthSV.value);
          const maxMs = safeMaxMsSV.value;
          const deltaMs = (event.translationX / widthPx) * maxMs;
          const nextStart = Math.max(
            0,
            Math.min(
              endMsSV.value - MIN_TRIM_SPAN_MS,
              Math.round(dragOriginMsSV.value + deltaMs),
            ),
          );
          const nextPx = (nextStart / maxMs) * widthPx;
          startPxSV.value = nextPx;
          playheadPxSV.value = nextPx;
          lastEmitMsSV.value = nextStart;
          scheduleOnRN(handleStartTrimUpdate, nextStart, false);
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleDragEnd, 'start', lastEmitMsSV.value);
        }),
    [
      dragOriginMsSV,
      endMsSV,
      handleDragEdgeStart,
      handleDragEnd,
      handleStartTrimUpdate,
      lastEmitMsSV,
      playheadPxSV,
      safeMaxMsSV,
      startMsSV,
      startPxSV,
      usableWidthSV,
    ],
  );

  const endHandleGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          dragOriginMsSV.value = endMsSV.value;
          lastEmitMsSV.value = endMsSV.value;
          scheduleOnRN(handleDragEdgeStart, 'end');
        })
        .onUpdate(event => {
          'worklet';
          const widthPx = Math.max(40, usableWidthSV.value);
          const maxMs = safeMaxMsSV.value;
          const deltaMs = (event.translationX / widthPx) * maxMs;
          const nextEnd = Math.min(
            maxMs,
            Math.max(
              startMsSV.value + MIN_TRIM_SPAN_MS,
              Math.round(dragOriginMsSV.value + deltaMs),
            ),
          );
          const nextPx = (nextEnd / maxMs) * widthPx;
          endPxSV.value = nextPx;
          playheadPxSV.value = nextPx;
          lastEmitMsSV.value = nextEnd;
          scheduleOnRN(handleEndTrimUpdate, nextEnd, false);
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleDragEnd, 'end', lastEmitMsSV.value);
        }),
    [
      dragOriginMsSV,
      endMsSV,
      endPxSV,
      handleDragEdgeStart,
      handleDragEnd,
      handleEndTrimUpdate,
      lastEmitMsSV,
      playheadPxSV,
      safeMaxMsSV,
      startMsSV,
      usableWidthSV,
    ],
  );

  const scrubGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onBegin(event => {
          'worklet';
          const widthPx = Math.max(40, usableWidthSV.value);
          const maxMs = safeMaxMsSV.value;
          const localX = Math.max(0, Math.min(widthPx, event.x));
          const targetMs = Math.round((localX / widthPx) * maxMs);
          dragOriginMsSV.value = targetMs;
          lastEmitMsSV.value = targetMs;
          playheadPxSV.value = localX;
          scheduleOnRN(handleDragEdgeStart, 'playhead');
          scheduleOnRN(handlePlayheadScrubUpdate, targetMs, true);
        })
        .onUpdate(event => {
          'worklet';
          const widthPx = Math.max(40, usableWidthSV.value);
          const maxMs = safeMaxMsSV.value;
          const deltaMs = (event.translationX / widthPx) * maxMs;
          const nextMs = Math.max(
            0,
            Math.min(maxMs, Math.round(dragOriginMsSV.value + deltaMs)),
          );
          playheadPxSV.value = (nextMs / maxMs) * widthPx;
          lastEmitMsSV.value = nextMs;
          scheduleOnRN(handlePlayheadScrubUpdate, nextMs, false);
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleDragEnd, 'playhead', lastEmitMsSV.value);
        }),
    [
      dragOriginMsSV,
      handleDragEdgeStart,
      handleDragEnd,
      handlePlayheadScrubUpdate,
      lastEmitMsSV,
      playheadPxSV,
      safeMaxMsSV,
      usableWidthSV,
    ],
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && measured !== stripWidth) {
      setStripWidth(measured);
    }
  };

  const isTrimming = activeDragEdge === 'start' || activeDragEdge === 'end';

  return (
    <View style={styles.section}>
      {/* Time ruler markers above filmstrip */}
      <View style={styles.rulerRow}>
        <Text style={styles.rulerTick}>{formatTimecode(0)}</Text>
        <Text style={styles.rulerTick}>{formatTimecode(safeMaxMs * 0.25)}</Text>
        <Text style={styles.rulerTick}>{formatTimecode(safeMaxMs * 0.5)}</Text>
        <Text style={styles.rulerTick}>{formatTimecode(safeMaxMs * 0.75)}</Text>
        <Text style={styles.rulerTick}>{formatTimecode(safeMaxMs)}</Text>
      </View>

      {/* Filmstrip Trimmer Container */}
      <View
        onLayout={handleLayout}
        style={styles.trimmerContainer}
        testID="precision-trim-timeline">
        {/* Background Filmstrip of Frame Thumbnails (UI-thread Gesture.Pan scrubber) */}
        <GestureDetector gesture={scrubGesture}>
          <View style={styles.filmstripTrack}>
            {Array.from({ length: FRAME_COUNT }).map((_, index) => {
              const frameUri =
                filmstripFrames[index] ??
                filmstripFrames[filmstripFrames.length - 1] ??
                clip.thumbnailUri;
              return frameUri ? (
                <Image
                  key={index}
                  source={{ uri: frameUri }}
                  style={styles.frameThumb}
                  resizeMode="cover"
                />
              ) : (
                <View
                  key={index}
                  style={[
                    styles.frameFallback,
                    index % 2 === 0 && styles.frameFallbackAlt,
                  ]}
                />
              );
            })}
          </View>
        </GestureDetector>

        {/* Left trimmed-out veil */}
        <Animated.View
          pointerEvents="none"
          style={[styles.dimMaskLeft, dimMaskLeftAnimStyle]}
        />

        {/* Right trimmed-out veil */}
        <Animated.View
          pointerEvents="none"
          style={[styles.dimMaskRight, dimMaskRightAnimStyle]}
        />

        {/* Selected Clip Highlight Frame */}
        <Animated.View
          pointerEvents="none"
          testID="trim-selected-region"
          style={[
            styles.selectedRegion,
            selectedRegionAnimStyle,
            isTrimming && styles.selectedRegionActive,
          ]}>
          <StudioGradient preset="accentSoft" direction="horizontal" />
        </Animated.View>

        {/* Draggable Start Handle (60fps native UI-thread Gesture.Pan) */}
        <GestureDetector gesture={startHandleGesture}>
          <Animated.View
            testID="trim-handle-start"
            accessibilityRole="adjustable"
            accessibilityLabel="Trim start handle"
            hitSlop={HANDLE_HIT_SLOP}
            style={[styles.handleTouchArea, startHandleAnimStyle]}>
            {activeDragEdge === 'start' ? (
              <View style={styles.handleTooltip}>
                <StudioGradient preset="accent" direction="horizontal" />
                <Text style={styles.handleTooltipText}>
                  {formatTimecode(trimStartMs)}
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.handleBar,
                styles.handleBarLeft,
                activeDragEdge === 'start' && styles.handleBarDragging,
              ]}>
              <StudioGradient preset="accent" direction="vertical" />
              <View style={styles.gripLine} />
            </View>
          </Animated.View>
        </GestureDetector>

        {/* Draggable End Handle (60fps native UI-thread Gesture.Pan) */}
        <GestureDetector gesture={endHandleGesture}>
          <Animated.View
            testID="trim-handle-end"
            accessibilityRole="adjustable"
            accessibilityLabel="Trim end handle"
            hitSlop={HANDLE_HIT_SLOP}
            style={[styles.handleTouchArea, endHandleAnimStyle]}>
            {activeDragEdge === 'end' ? (
              <View style={styles.handleTooltip}>
                <StudioGradient preset="accent" direction="horizontal" />
                <Text style={styles.handleTooltipText}>
                  {formatTimecode(trimEndMs)}
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.handleBar,
                styles.handleBarRight,
                activeDragEdge === 'end' && styles.handleBarDragging,
              ]}>
              <StudioGradient preset="accent" direction="vertical" />
              <View style={styles.gripLine} />
            </View>
          </Animated.View>
        </GestureDetector>

        {/* Precision Vertical Playhead Indicator (60fps UI-thread transform) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.playheadNeedle, playheadAnimStyle]}>
          <View style={styles.playheadDiamond} />
          <View style={styles.playheadShaft} />
        </Animated.View>
      </View>

      {/* Multi-clip switcher strip (highlights active clip in purple) */}
      {allVideoClips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.clipSwitcherRow}>
          {allVideoClips.map((item, idx) => {
            const isSelected = item.id === clip.id;
            return (
              <Pressable
                key={item.id}
                testID={`trim-clip-pill-${item.id}`}
                onPress={() => onSelectClip(item.id)}
                style={[
                  styles.clipPill,
                  isSelected && styles.clipPillSelected,
                ]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.clipPillTitle,
                    isSelected && styles.clipPillTitleSelected,
                  ]}>
                  Clip {idx + 1} · {formatTimecode(item.timelineDurationMs)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: colors.timelineBackground,
  },
  rulerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: HANDLE_WIDTH,
    marginBottom: 6,
  },
  rulerTick: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textMuted,
  },
  trimmerContainer: {
    height: 76,
    position: 'relative',
    justifyContent: 'center',
  },
  filmstripTrack: {
    position: 'absolute',
    left: HANDLE_WIDTH,
    right: HANDLE_WIDTH,
    top: 8,
    bottom: 8,
    flexDirection: 'row',
    borderRadius: radii.xs,
    overflow: 'hidden',
    backgroundColor: colors.secondaryBackground,
  },
  frameThumb: {
    flex: 1,
    height: '100%',
    borderRightWidth: 0.5,
    borderRightColor: colors.canvasSurface,
  },
  frameFallback: {
    flex: 1,
    height: '100%',
    backgroundColor: colors.cardBackground,
  },
  frameFallbackAlt: {
    backgroundColor: colors.elevatedSurface,
  },
  dimMaskLeft: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    backgroundColor: 'rgba(14, 15, 17, 0.76)',
  },
  dimMaskRight: {
    position: 'absolute',
    right: 0,
    top: 8,
    bottom: 8,
    backgroundColor: 'rgba(14, 15, 17, 0.76)',
  },
  selectedRegion: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    borderTopWidth: 3,
    borderBottomWidth: 3,
    borderColor: colors.accent,
    overflow: 'hidden',
  },
  selectedRegionActive: {
    borderColor: colors.accentText,
    backgroundColor: colors.accentMuted,
  },
  handleTouchArea: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: HANDLE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  handleBar: {
    width: HANDLE_WIDTH,
    height: 64,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  handleBarLeft: {
    borderTopLeftRadius: radii.sm,
    borderBottomLeftRadius: radii.sm,
  },
  handleBarRight: {
    borderTopRightRadius: radii.sm,
    borderBottomRightRadius: radii.sm,
  },
  handleBarDragging: {
    backgroundColor: colors.accentText,
    height: 68,
  },
  gripLine: {
    width: 3,
    height: 22,
    borderRadius: 2,
    backgroundColor: colors.textOnAccent,
  },
  handleTooltip: {
    position: 'absolute',
    top: -28,
    backgroundColor: colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.xs,
    minWidth: 56,
    alignItems: 'center',
    overflow: 'hidden',
  },
  handleTooltipText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  playheadNeedle: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2,
    alignItems: 'center',
    zIndex: 5,
  },
  playheadDiamond: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: colors.textPrimary,
    borderWidth: 1.5,
    borderColor: colors.accent,
    transform: [{ rotate: '45deg' }],
  },
  playheadShaft: {
    width: 2,
    flex: 1,
    backgroundColor: colors.textPrimary,
  },
  clipSwitcherRow: {
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  clipPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clipPillSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  clipPillTitle: {
    ...typography.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
  clipPillTitleSelected: {
    color: colors.accent,
    fontWeight: '700',
  },
});
