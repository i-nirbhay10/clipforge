import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path, Polygon } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { AppIcon, StudioGradient } from '../../../components';
import {
  TimelineSelectionRange,
  useEditorUiStore,
} from '../../../store/useEditorUiStore';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { TimelineClip, TimelineTrack, TrackType } from '../../../types';
import {
  formatDuration,
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
  triggerHapticTick,
} from '../../../utils';
import {
  LiveClipAdjustState,
  TimelineClipBlock,
} from './TimelineClipBlock';
import { TIMELINE_RULER_HEIGHT, TimelineRuler } from './TimelineRuler';

function LiveScrubTimeBadgeBase() {
  const playheadMs = useEditorUiStore(state => state.playheadMs);
  return (
    <View pointerEvents="none" style={styles.scrubBadge}>
      <StudioGradient preset="ochre" direction="horizontal" />
      <Text style={styles.scrubBadgeText}>{formatTimecode(playheadMs)}</Text>
    </View>
  );
}

const LiveScrubTimeBadge = React.memo(LiveScrubTimeBadgeBase);

function MiniTimecodeReadoutBase({ totalDurationMs }: { totalDurationMs: number }) {
  const playheadMs = useEditorUiStore(state => state.playheadMs);
  return (
    <Text style={styles.miniTimecodeText}>
      {formatDuration(playheadMs)} / {formatDuration(totalDurationMs)}
    </Text>
  );
}

const MiniTimecodeReadout = React.memo(MiniTimecodeReadoutBase);

interface EditorTimelineProps {
  tracks: TimelineTrack[];
  totalDurationMs: number;
  aspectRatio?: string;
  playheadMs?: number;
  isPlaying: boolean;
  zoom: number;
  selectedClipId: string | null;
  selectedTrackType?: TrackType | null;
  selectionRangeMs?: TimelineSelectionRange | null;
  selectedTransitionClipId?: string | null;
  forceCollapsed?: boolean;
  isOriginalAudioMuted?: boolean;
  onToggleOriginalAudioMute?: () => void;
  onScrub: (timeMs: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onLongPressClip?: (clipId: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSetZoom?: (nextZoom: number) => void;
  onPressAspectRatio?: () => void;
  onQuickSplit?: () => void;
  onDeleteAudioClip?: (clipId: string) => void;
  onInlineTrimClip?: (
    clipId: string,
    edge: 'start' | 'end',
    deltaMs: number,
  ) => void;
  onRepositionClip?: (clipId: string, nextStartMs: number) => void;
  onReorderVideoClip?: (clipId: string, direction: 'left' | 'right') => void;
  onAddVideoClip: () => void;
  onAddOverlayClip: () => void;
  onAddAudioTrack: () => void;
  onAddTextTrack: () => void;
  onPressTransitionSeam?: (incomingClipId: string) => void;
}

const RAIL_WIDTH = 42;
const BASE_PIXELS_PER_SECOND = 40;
const RULER_HEIGHT = TIMELINE_RULER_HEIGHT;
const LANE_V1_H = 48;
const LANE_V2_H = 32;
const LANE_A1_H = 38;
const LANE_T1_H = 30;

function EditorTimelineBase({
  tracks,
  totalDurationMs,
  aspectRatio,
  playheadMs: playheadMsProp,
  isPlaying,
  zoom,
  selectedClipId,
  selectedTrackType = null,
  selectionRangeMs = null,
  selectedTransitionClipId = null,
  forceCollapsed = false,
  isOriginalAudioMuted = false,
  onToggleOriginalAudioMute,
  onScrub,
  onSelectClip,
  onLongPressClip,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  onPressAspectRatio,
  onQuickSplit,
  onDeleteAudioClip,
  onInlineTrimClip,
  onRepositionClip,
  onReorderVideoClip,
  onAddVideoClip,
  onAddOverlayClip,
  onAddAudioTrack,
  onAddTextTrack,
  onPressTransitionSeam,
}: EditorTimelineProps) {
  const { width, height: screenHeight } = useWindowDimensions();
  const containerWidth = Math.min(960, width) - spacing.compact * 2;
  const viewportWidth = Math.max(180, containerWidth - RAIL_WIDTH);
  const halfViewport = Math.floor(viewportWidth / 2);
  const pixelsPerSecond = BASE_PIXELS_PER_SECOND * zoom;
  const maxScrollX = Math.max(0, (totalDurationMs / 1000) * pixelsPerSecond);
  const trackSpanWidth =
    Math.max(10, Math.ceil(totalDurationMs / 1000) + 4) * pixelsPerSecond;
  const totalCanvasWidth = halfViewport * 2 + trackSpanWidth;

  const initialPlayheadMs =
    playheadMsProp ?? useEditorUiStore.getState().playheadMs;
  const isScrubbingRef = useRef(false);
  const isMiniScrubbingRef = useRef(false);
  const lastOffsetXRef = useRef((initialPlayheadMs / 1000) * pixelsPerSecond);
  const lastScrubEmitAtRef = useRef(0);
  const lastScrubEmitMsRef = useRef(-1);
  const playheadMsRef = useRef(initialPlayheadMs);
  if (playheadMsProp !== undefined) {
    playheadMsRef.current = playheadMsProp;
  }
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const playbackAnchorRef = useRef<{ startedAt: number; startMs: number } | null>(
    null,
  );

  const [isUserExpanded, setIsUserExpanded] = useState(true);
  const isExpanded = isUserExpanded && !forceCollapsed;
  const [miniBarWidth, setMiniBarWidth] = useState(140);
  const [isHandleLocked, setIsHandleLocked] = useState(false);
  const [isScrubbingUi, setIsScrubbingUi] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [liveAdjust, setLiveAdjust] = useState<LiveClipAdjustState | null>(null);

  // Smooth 60fps UI-thread SharedValues for direct timeline scrubbing, playback glide & expand/collapse
  const expandProgress = useSharedValue(1);
  const timelineOffsetX = useSharedValue(
    (initialPlayheadMs / 1000) * pixelsPerSecond,
  );
  const scrubActiveScale = useSharedValue(1);
  const miniScrubRatio = useSharedValue(
    totalDurationMs > 0
      ? Math.min(1, Math.max(0, initialPlayheadMs / totalDurationMs))
      : 0,
  );
  const maxScrollXSV = useSharedValue(maxScrollX);
  const pixelsPerSecondSV = useSharedValue(pixelsPerSecond);
  const miniBarWidthSV = useSharedValue(miniBarWidth);
  const zoomSV = useSharedValue(zoom);
  const pinchStartZoomSV = useSharedValue(zoom);
  const lastPinchScaleSV = useSharedValue(1);
  const panStartOffsetX = useSharedValue(0);
  const isUiScrubbingSV = useSharedValue(false);
  const lastWorkletEmitMs = useSharedValue(-1);
  const gestureLockedSV = useSharedValue(false);

  useEffect(() => {
    maxScrollXSV.value = maxScrollX;
    pixelsPerSecondSV.value = pixelsPerSecond;
    zoomSV.value = zoom;
  }, [maxScrollX, maxScrollXSV, pixelsPerSecond, pixelsPerSecondSV, zoom, zoomSV]);

  useEffect(() => {
    miniBarWidthSV.value = miniBarWidth;
  }, [miniBarWidth, miniBarWidthSV]);

  const handleGestureLockChange = useCallback(
    (locked: boolean) => {
      gestureLockedSV.value = locked;
      setIsHandleLocked(locked);
    },
    [gestureLockedSV],
  );

  const handleToggleExpanded = useCallback(() => {
    triggerHapticSelection();
    setIsUserExpanded(prev => !prev);
  }, []);

  useEffect(() => {
    expandProgress.value = withTiming(isExpanded ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [expandProgress, isExpanded]);

  const audioTrackCount = Math.max(
    1,
    tracks.filter(t => t.type === 'audio').length,
  );
  // Keep the visible timeline height constant (4-lane studio footprint) when extra
  // audio tracks are added, scrolling additional audio layers smoothly inside the stage.
  const baseStageHeight =
    RULER_HEIGHT + LANE_V1_H + LANE_V2_H + LANE_A1_H + LANE_T1_H + 2;
  const dynamicStageHeight =
    RULER_HEIGHT +
    LANE_V1_H +
    LANE_V2_H +
    audioTrackCount * LANE_A1_H +
    LANE_T1_H +
    2;
  const maxVisibleStageHeight = Math.max(150, Math.round(screenHeight * 0.34));
  const visibleStageHeight = Math.min(baseStageHeight, maxVisibleStageHeight);
  const needsVerticalTrackScroll = dynamicStageHeight > visibleStageHeight;

  const stageAnimatedStyle = useAnimatedStyle(() => ({
    height: expandProgress.value * visibleStageHeight,
    opacity: expandProgress.value,
  }));

  const chevronAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(1 - expandProgress.value) * 180}deg` }],
  }));

  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -timelineOffsetX.value }],
  }));

  const playheadHeadAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scrubActiveScale.value }],
  }));

  const miniFillAnimatedStyle = useAnimatedStyle(() => ({
    width: `${Math.round(miniScrubRatio.value * 100)}%`,
  }));

  const miniThumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: miniScrubRatio.value * Math.max(0, miniBarWidth - 12) },
    ],
  }));

  const scrubRefs = useRef({
    pixelsPerSecond,
    totalDurationMs,
    maxScrollX,
    halfViewport,
    onScrub,
  });
  scrubRefs.current = {
    pixelsPerSecond,
    totalDurationMs,
    maxScrollX,
    halfViewport,
    onScrub,
  };

  const emitScrubThrottled = useCallback((offsetX: number, force = false) => {
    const {
      pixelsPerSecond: pps,
      totalDurationMs: maxMs,
      onScrub: emit,
    } = scrubRefs.current;
    const nextMs = Math.min(
      Math.max(maxMs, 0),
      Math.max(0, Math.round((offsetX / Math.max(1, pps)) * 1000)),
    );
    const now = Date.now();
    if (
      force ||
      (now - lastScrubEmitAtRef.current >= 33 &&
        Math.abs(nextMs - lastScrubEmitMsRef.current) >= 16)
    ) {
      lastScrubEmitAtRef.current = now;
      lastScrubEmitMsRef.current = nextMs;
      emit(nextMs);
    }
  }, []);

  const lastWholeSecondTickRef = useRef(-1);

  const handleWorkletScrubStart = useCallback(
    (offsetX: number) => {
      isScrubbingRef.current = true;
      setIsScrubbingUi(true);
      playbackAnchorRef.current = null;
      lastOffsetXRef.current = offsetX;
      lastWholeSecondTickRef.current = Math.floor(
        offsetX / Math.max(1, scrubRefs.current.pixelsPerSecond),
      );
      triggerHapticTick(30);
      emitScrubThrottled(offsetX, true);
    },
    [emitScrubThrottled],
  );

  const handleWorkletScrubMove = useCallback(
    (offsetX: number) => {
      lastOffsetXRef.current = offsetX;
      const wholeSec = Math.floor(
        offsetX / Math.max(1, scrubRefs.current.pixelsPerSecond),
      );
      if (wholeSec !== lastWholeSecondTickRef.current) {
        lastWholeSecondTickRef.current = wholeSec;
        triggerHapticTick(55);
      }
      emitScrubThrottled(offsetX, false);
    },
    [emitScrubThrottled],
  );

  const handleWorkletScrubEnd = useCallback(
    (offsetX: number) => {
      isScrubbingRef.current = false;
      setIsScrubbingUi(false);
      lastOffsetXRef.current = offsetX;
      emitScrubThrottled(offsetX, true);
    },
    [emitScrubThrottled],
  );

  const handleMiniScrubStart = useCallback(
    (ratio: number) => {
      isMiniScrubbingRef.current = true;
      playbackAnchorRef.current = null;
      const { maxScrollX: maxX, totalDurationMs: maxMs, onScrub: emit } =
        scrubRefs.current;
      lastOffsetXRef.current = ratio * maxX;
      triggerHapticTick(30);
      if (maxMs > 0) {
        emit(Math.round(ratio * maxMs));
      }
    },
    [],
  );

  const lastMiniEmitAtRef = useRef(0);
  const handleMiniScrubMove = useCallback((ratio: number) => {
    const { maxScrollX: maxX, totalDurationMs: maxMs, onScrub: emit } =
      scrubRefs.current;
    lastOffsetXRef.current = ratio * maxX;
    const now = Date.now();
    if (maxMs > 0 && now - lastMiniEmitAtRef.current >= 28) {
      lastMiniEmitAtRef.current = now;
      emit(Math.round(ratio * maxMs));
    }
  }, []);

  const handleMiniScrubEnd = useCallback((ratio: number) => {
    isMiniScrubbingRef.current = false;
    const { maxScrollX: maxX, totalDurationMs: maxMs, onScrub: emit } =
      scrubRefs.current;
    lastOffsetXRef.current = ratio * maxX;
    if (maxMs > 0) {
      emit(Math.round(ratio * maxMs));
    }
  }, []);

  // Native UI-thread mini seek bar pan gesture (recreated per collapse cycle so GestureDetector never reuses a workletized gesture)
  const miniScrubGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!isExpanded)
        .minPointers(1)
        .maxPointers(1)
        .onBegin(event => {
          'worklet';
          cancelAnimation(timelineOffsetX);
          cancelAnimation(miniScrubRatio);
          const ratio = Math.min(
            1,
            Math.max(0, event.x / Math.max(40, miniBarWidthSV.value)),
          );
          miniScrubRatio.value = ratio;
          timelineOffsetX.value = ratio * maxScrollXSV.value;
          scheduleOnRN(handleMiniScrubStart, ratio);
        })
        .onUpdate(event => {
          'worklet';
          const ratio = Math.min(
            1,
            Math.max(0, event.x / Math.max(40, miniBarWidthSV.value)),
          );
          miniScrubRatio.value = ratio;
          timelineOffsetX.value = ratio * maxScrollXSV.value;
          scheduleOnRN(handleMiniScrubMove, ratio);
        })
        .onFinalize(() => {
          'worklet';
          scheduleOnRN(handleMiniScrubEnd, miniScrubRatio.value);
        }),
    [
      handleMiniScrubEnd,
      handleMiniScrubMove,
      handleMiniScrubStart,
      isExpanded,
      maxScrollXSV,
      miniBarWidthSV,
      miniScrubRatio,
      timelineOffsetX,
    ],
  );

  const handleMiniBarLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 20) {
      setMiniBarWidth(measured);
    }
  }, []);

  // Native UI-thread two-finger pinch-to-zoom gesture
  const lastPinchEmitAtRef = useRef(0);
  const handlePinchZoomChange = useCallback(
    (nextZoom: number) => {
      if (!onSetZoom) {
        return;
      }
      const now = Date.now();
      if (now - lastPinchEmitAtRef.current < 36) {
        return;
      }
      lastPinchEmitAtRef.current = now;
      onSetZoom(nextZoom);
    },
    [onSetZoom],
  );

  // Build both Pan and Pinch together in one useMemo so Gesture.Simultaneous never
  // reuses a previously-workletized child Gesture instance when dependencies update.
  const composedCanvasGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(!isHandleLocked)
      .minPointers(1)
      .maxPointers(1)
      .activeOffsetX([-3, 3])
      .failOffsetY([-18, 18])
      .onStart(() => {
        'worklet';
        if (gestureLockedSV.value) {
          return;
        }
        cancelAnimation(timelineOffsetX);
        cancelAnimation(miniScrubRatio);
        const currentX = timelineOffsetX.value;
        panStartOffsetX.value = currentX;
        isUiScrubbingSV.value = true;
        lastWorkletEmitMs.value = -1;
        scrubActiveScale.value = withTiming(1.24, { duration: 90 });
        scheduleOnRN(handleWorkletScrubStart, currentX);
      })
      .onUpdate(event => {
        'worklet';
        if (!isUiScrubbingSV.value) {
          return;
        }
        const maxX = maxScrollXSV.value;
        const nextX = Math.max(
          0,
          Math.min(maxX, panStartOffsetX.value - event.translationX),
        );
        timelineOffsetX.value = nextX;
        miniScrubRatio.value = maxX > 0 ? nextX / maxX : 0;

        const pps = Math.max(1, pixelsPerSecondSV.value);
        const nextMs = Math.round((nextX / pps) * 1000);
        if (Math.abs(nextMs - lastWorkletEmitMs.value) >= 16) {
          lastWorkletEmitMs.value = nextMs;
          scheduleOnRN(handleWorkletScrubMove, nextX);
        }
      })
      .onFinalize(() => {
        'worklet';
        if (!isUiScrubbingSV.value) {
          return;
        }
        isUiScrubbingSV.value = false;
        scrubActiveScale.value = withTiming(1, { duration: 120 });
        scheduleOnRN(handleWorkletScrubEnd, timelineOffsetX.value);
      });

    const pinch = Gesture.Pinch()
      .enabled(Boolean(onSetZoom))
      .onStart(() => {
        'worklet';
        pinchStartZoomSV.value = zoomSV.value;
        lastPinchScaleSV.value = 1;
        isUiScrubbingSV.value = false;
        scrubActiveScale.value = withTiming(1, { duration: 80 });
      })
      .onUpdate(event => {
        'worklet';
        if (Math.abs(event.scale - lastPinchScaleSV.value) < 0.03) {
          return;
        }
        lastPinchScaleSV.value = event.scale;
        const clamped = Math.min(
          6.0,
          Math.max(0.5, pinchStartZoomSV.value * event.scale),
        );
        const rounded = Math.round(clamped * 20) / 20;
        scheduleOnRN(handlePinchZoomChange, rounded);
      });

    return Gesture.Simultaneous(pan, pinch);
  }, [
    gestureLockedSV,
    handlePinchZoomChange,
    handleWorkletScrubEnd,
    handleWorkletScrubMove,
    handleWorkletScrubStart,
    isHandleLocked,
    isUiScrubbingSV,
    lastPinchScaleSV,
    lastWorkletEmitMs,
    maxScrollXSV,
    miniScrubRatio,
    onSetZoom,
    panStartOffsetX,
    pinchStartZoomSV,
    pixelsPerSecondSV,
    scrubActiveScale,
    timelineOffsetX,
    zoomSV,
  ]);

  // Direct 60fps native UI-thread drag on the centered orange playhead needle
  const playheadPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .activeOffsetX([-2, 2])
        .onStart(() => {
          'worklet';
          cancelAnimation(timelineOffsetX);
          cancelAnimation(miniScrubRatio);
          const currentX = timelineOffsetX.value;
          panStartOffsetX.value = currentX;
          isUiScrubbingSV.value = true;
          lastWorkletEmitMs.value = -1;
          scrubActiveScale.value = withTiming(1.28, { duration: 90 });
          scheduleOnRN(handleWorkletScrubStart, currentX);
        })
        .onUpdate(event => {
          'worklet';
          if (!isUiScrubbingSV.value) {
            return;
          }
          const maxX = maxScrollXSV.value;
          const nextX = Math.max(
            0,
            Math.min(maxX, panStartOffsetX.value + event.translationX),
          );
          timelineOffsetX.value = nextX;
          miniScrubRatio.value = maxX > 0 ? nextX / maxX : 0;

          const pps = Math.max(1, pixelsPerSecondSV.value);
          const nextMs = Math.round((nextX / pps) * 1000);
          if (Math.abs(nextMs - lastWorkletEmitMs.value) >= 16) {
            lastWorkletEmitMs.value = nextMs;
            scheduleOnRN(handleWorkletScrubMove, nextX);
          }
        })
        .onFinalize(() => {
          'worklet';
          if (!isUiScrubbingSV.value) {
            return;
          }
          isUiScrubbingSV.value = false;
          scrubActiveScale.value = withTiming(1, { duration: 120 });
          scheduleOnRN(handleWorkletScrubEnd, timelineOffsetX.value);
        }),
    [
      handleWorkletScrubEnd,
      handleWorkletScrubMove,
      handleWorkletScrubStart,
      isUiScrubbingSV,
      lastWorkletEmitMs,
      maxScrollXSV,
      miniScrubRatio,
      panStartOffsetX,
      pixelsPerSecondSV,
      scrubActiveScale,
      timelineOffsetX,
    ],
  );

  // Tap directly anywhere on the time ruler to seek cleanly to that exact timestamp
  const handleRulerPress = useCallback(
    (event: GestureResponderEvent) => {
      const { maxScrollX: maxX, halfViewport: inset } = scrubRefs.current;
      const targetX = Math.max(
        0,
        Math.min(maxX, event.nativeEvent.locationX - inset),
      );
      playbackAnchorRef.current = null;
      cancelAnimation(timelineOffsetX);
      cancelAnimation(miniScrubRatio);
      lastOffsetXRef.current = targetX;
      timelineOffsetX.value = withTiming(targetX, {
        duration: 110,
        easing: Easing.out(Easing.cubic),
      });
      miniScrubRatio.value = maxX > 0 ? targetX / maxX : 0;
      triggerHapticTick(30);
      emitScrubThrottled(targetX, true);
    },
    [emitScrubThrottled, miniScrubRatio, timelineOffsetX],
  );

  // Fluid 60fps UI-thread linear playback glide synchronized with ExoPlayer clock
  useEffect(() => {
    if (isScrubbingRef.current || isMiniScrubbingRef.current) {
      return;
    }

    if (isPlaying && totalDurationMs > 0) {
      const anchor = playbackAnchorRef.current;
      const rawStartMs = anchor
        ? anchor.startMs + Math.max(0, Date.now() - anchor.startedAt)
        : playheadMsRef.current;
      const startMs = Math.min(totalDurationMs, Math.max(0, rawStartMs));
      const remainingMs = Math.max(0, totalDurationMs - startMs);
      const startX = (startMs / 1000) * pixelsPerSecond;
      const endX = (totalDurationMs / 1000) * pixelsPerSecond;

      playbackAnchorRef.current = { startedAt: Date.now(), startMs };
      lastOffsetXRef.current = startX;
      cancelAnimation(timelineOffsetX);
      timelineOffsetX.value = startX;

      cancelAnimation(miniScrubRatio);
      miniScrubRatio.value = startMs / totalDurationMs;

      if (remainingMs > 0) {
        timelineOffsetX.value = withTiming(endX, {
          duration: remainingMs,
          easing: Easing.linear,
        });
        miniScrubRatio.value = withTiming(1, {
          duration: remainingMs,
          easing: Easing.linear,
        });
      }

      return () => {
        cancelAnimation(timelineOffsetX);
        cancelAnimation(miniScrubRatio);
      };
    }

    playbackAnchorRef.current = null;
    cancelAnimation(timelineOffsetX);
    cancelAnimation(miniScrubRatio);
    const exactX = (playheadMsRef.current / 1000) * pixelsPerSecond;
    lastOffsetXRef.current = exactX;
    timelineOffsetX.value = exactX;
    miniScrubRatio.value =
      totalDurationMs > 0
        ? Math.min(1, Math.max(0, playheadMsRef.current / totalDurationMs))
        : 0;
  }, [
    isPlaying,
    miniScrubRatio,
    pixelsPerSecond,
    timelineOffsetX,
    totalDurationMs,
  ]);

  // Sync canvas SharedValues directly from store without re-rendering EditorTimeline during scrubbing/playback
  const syncFromPlayheadMs = useCallback(
    (nextPlayheadMs: number) => {
      playheadMsRef.current = nextPlayheadMs;
      if (isScrubbingRef.current || isMiniScrubbingRef.current) {
        return;
      }
      const { pixelsPerSecond: pps, totalDurationMs: maxMs } = scrubRefs.current;

      if (isPlayingRef.current) {
        const anchor = playbackAnchorRef.current;
        if (anchor && maxMs > 0) {
          const expectedMs = anchor.startMs + (Date.now() - anchor.startedAt);
          if (Math.abs(expectedMs - nextPlayheadMs) > 260) {
            const clampedMs = Math.min(maxMs, Math.max(0, nextPlayheadMs));
            const remainingMs = Math.max(0, maxMs - clampedMs);
            const nextX = (clampedMs / 1000) * pps;
            const endX = (maxMs / 1000) * pps;

            playbackAnchorRef.current = {
              startedAt: Date.now(),
              startMs: clampedMs,
            };
            lastOffsetXRef.current = nextX;
            cancelAnimation(timelineOffsetX);
            timelineOffsetX.value = nextX;
            cancelAnimation(miniScrubRatio);
            miniScrubRatio.value = clampedMs / maxMs;

            if (remainingMs > 0) {
              timelineOffsetX.value = withTiming(endX, {
                duration: remainingMs,
                easing: Easing.linear,
              });
              miniScrubRatio.value = withTiming(1, {
                duration: remainingMs,
                easing: Easing.linear,
              });
            }
          }
        }
        return;
      }

      const targetX = (nextPlayheadMs / 1000) * pps;
      lastOffsetXRef.current = targetX;
      timelineOffsetX.value = targetX;
      miniScrubRatio.value =
        maxMs > 0 ? Math.min(1, Math.max(0, nextPlayheadMs / maxMs)) : 0;
    },
    [miniScrubRatio, timelineOffsetX],
  );

  // Imperative Zustand subscription: 0 React re-renders of timeline/clips/filmstrips while scrubbing or playing
  useEffect(() => {
    if (playheadMsProp !== undefined) {
      syncFromPlayheadMs(playheadMsProp);
      return undefined;
    }
    syncFromPlayheadMs(useEditorUiStore.getState().playheadMs);
    return useEditorUiStore.subscribe((state, prev) => {
      if (state.playheadMs !== prev.playheadMs) {
        syncFromPlayheadMs(state.playheadMs);
      }
    });
  }, [playheadMsProp, syncFromPlayheadMs]);

  const mainVideoTrack = tracks.find(t => t.type === 'video');
  const overlayTrack = tracks.find(t => t.type === 'overlay');
  const audioTracks = tracks.filter(t => t.type === 'audio');
  const displayAudioTracks: Array<TimelineTrack | null> =
    audioTracks.length > 0 ? audioTracks : [null];
  const textTrack = tracks.find(t => t.type === 'text');

  const mainVideoClips = mainVideoTrack?.clips ?? [];
  const videoTimelineEndMs = useMemo(
    () =>
      (mainVideoTrack?.clips ?? []).reduce(
        (maxEnd, clip) =>
          Math.max(maxEnd, clip.timelineStartMs + clip.timelineDurationMs),
        0,
      ),
    [mainVideoTrack],
  );
  const selectedVideoIndex = selectedClipId
    ? mainVideoClips.findIndex(c => c.id === selectedClipId)
    : -1;
  const canReorderLeft =
    selectedVideoIndex > 0 && Boolean(onReorderVideoClip);
  const canReorderRight =
    selectedVideoIndex >= 0 &&
    selectedVideoIndex < mainVideoClips.length - 1 &&
    Boolean(onReorderVideoClip);

  // Keep added audio tracks cleanly separated from original video audio
  const addedAudioClips: TimelineClip[] = useMemo(
    () => audioTracks.flatMap(t => t.clips),
    [audioTracks],
  );

  // Pre-compute subtle GPU-composited vertical second grid lines behind track lanes
  const tracksTotalHeight =
    LANE_V1_H + LANE_V2_H + audioTrackCount * LANE_A1_H + LANE_T1_H;
  const gridLinePath = useMemo(() => {
    const displaySeconds = Math.max(10, Math.ceil(totalDurationMs / 1000) + 4);
    const majorStepSec =
      pixelsPerSecond >= 38
        ? 1
        : pixelsPerSecond >= 19
          ? 2
          : pixelsPerSecond >= 9
            ? 5
            : 10;
    const segments: string[] = [];
    for (let sec = 0; sec <= displaySeconds; sec += majorStepSec) {
      const x = Math.round(halfViewport + sec * pixelsPerSecond);
      segments.push(`M${x} 0V${tracksTotalHeight}`);
    }
    return segments.join(' ');
  }, [halfViewport, pixelsPerSecond, totalDurationMs, tracksTotalHeight]);
  const projectEndGridX = Math.round(
    halfViewport + (Math.max(0, totalDurationMs) / 1000) * pixelsPerSecond,
  );

  // Build shared cross-track snap anchors (0ms, playhead, clip edges, and detected audio beat markers)
  const snapTargetsByClipId = useMemo(() => {
    const allClips = tracks.flatMap(t => t.clips);
    const beatAnchors: number[] = [];
    for (const clip of allClips) {
      if (clip.type === 'audio' && clip.beatMarkersMs?.length) {
        for (const offsetMs of clip.beatMarkersMs) {
          beatAnchors.push(Math.round(clip.timelineStartMs + offsetMs));
        }
      }
    }
    const map: Record<string, number[]> = {};
    const currentPlayhead = Math.round(playheadMsRef.current);
    for (const targetClip of allClips) {
      const set = new Set<number>([0, currentPlayhead, ...beatAnchors]);
      for (const other of allClips) {
        if (other.id === targetClip.id) {
          continue;
        }
        set.add(Math.round(other.timelineStartMs));
        set.add(Math.round(other.timelineStartMs + other.timelineDurationMs));
      }
      map[targetClip.id] = Array.from(set);
    }
    return map;
  }, [tracks]);

  return (
    <View style={styles.container}>
      <View style={styles.innerCard}>
      {/* Compact Timeline Controls, Mini Scrubber (when collapsed) & Expand/Collapse Bar */}
      <View style={styles.controlsStrip}>
        <StudioGradient preset="surfaceHeader" direction="vertical" />
        <Pressable
          testID="timeline-collapse-toggle"
          accessibilityRole="button"
          accessibilityLabel={
            isExpanded ? 'Collapse timeline seek bars' : 'Expand timeline seek bars'
          }
          accessibilityState={{ expanded: isExpanded }}
          hitSlop={6}
          onPress={handleToggleExpanded}
          style={({ pressed }) => [
            styles.collapseToggleBtn,
            !isExpanded && styles.collapseToggleBtnCollapsed,
            pressed && styles.btnPressed,
          ]}>
          {!isExpanded ? (
            <StudioGradient preset="accentSoft" direction="horizontal" />
          ) : null}
          <Animated.View style={chevronAnimatedStyle}>
            <AppIcon
              name="chevronDown"
              size={13}
              color={isExpanded ? colors.textSecondary : colors.accent}
            />
          </Animated.View>
          {!isExpanded ? (
            <Text style={styles.collapseToggleLabel}>Tracks</Text>
          ) : null}
        </Pressable>

        {!isExpanded ? (
          <View style={styles.miniScrubRow}>
            <GestureDetector gesture={miniScrubGesture}>
              <View
                testID="timeline-mini-scrubber"
                onLayout={handleMiniBarLayout}
                style={styles.miniScrubWrap}>
                <View style={styles.miniScrubTrack}>
                  <Animated.View
                    style={[styles.miniScrubFill, miniFillAnimatedStyle]}>
                    <StudioGradient preset="ochre" direction="horizontal" />
                  </Animated.View>
                </View>
                <Animated.View
                  pointerEvents="none"
                  style={[styles.miniScrubThumb, miniThumbAnimatedStyle]}>
                  <StudioGradient preset="ochre" direction="diagonal" />
                </Animated.View>
              </View>
            </GestureDetector>
            <MiniTimecodeReadout totalDurationMs={totalDurationMs} />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.controlsScroll}
            contentContainerStyle={styles.controlsScrollContent}>
            <View style={styles.leftControlGroup}>
              {aspectRatio && onPressAspectRatio ? (
                <Pressable
                  testID="timeline-aspect-chip"
                  accessibilityRole="button"
                  accessibilityLabel={`Aspect ratio ${aspectRatio}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onPressAspectRatio();
                  }}
                  style={({ pressed }) => [
                    styles.aspectChip,
                    pressed && styles.btnPressed,
                  ]}>
                  <AppIcon name="aspect" size={12} color={colors.primary} />
                  <Text style={styles.aspectChipText}>{aspectRatio}</Text>
                </Pressable>
              ) : null}

              <Pressable
                testID="timeline-add-clip"
                accessibilityRole="button"
                accessibilityLabel="Add video clip"
                onPress={onAddVideoClip}
                style={({ pressed }) => [
                  styles.addClipBtn,
                  pressed && styles.btnPressed,
                ]}>
                <AppIcon name="plus" size={13} color={colors.primary} />
              </Pressable>

              <Pressable
                testID="timeline-snap-toggle"
                accessibilityRole="switch"
                accessibilityState={{ checked: snapEnabled }}
                accessibilityLabel={
                  snapEnabled ? 'Magnetic sync snap on' : 'Magnetic sync snap off'
                }
                hitSlop={4}
                onPress={() => {
                  triggerHapticSelection();
                  setSnapEnabled(prev => !prev);
                }}
                style={({ pressed }) => [
                  styles.snapPill,
                  snapEnabled && styles.snapPillActive,
                  pressed && styles.btnPressed,
                ]}>
                <AppIcon
                  name="compare"
                  size={12}
                  color={
                    snapEnabled
                      ? colors.onSecondaryContainer
                      : colors.textSecondary
                  }
                />
              </Pressable>

              {selectedVideoIndex >= 0 && mainVideoClips.length > 1 ? (
                <View style={styles.reorderGroup}>
                  <Pressable
                    testID="timeline-move-left"
                    accessibilityRole="button"
                    accessibilityLabel="Move selected clip earlier"
                    disabled={!canReorderLeft}
                    onPress={() =>
                      selectedClipId &&
                      onReorderVideoClip?.(selectedClipId, 'left')
                    }
                    style={[
                      styles.reorderBtn,
                      !canReorderLeft && styles.reorderBtnDisabled,
                    ]}>
                    <AppIcon
                      name="chevronLeft"
                      size={13}
                      color={colors.textPrimary}
                    />
                  </Pressable>
                  <Pressable
                    testID="timeline-move-right"
                    accessibilityRole="button"
                    accessibilityLabel="Move selected clip later"
                    disabled={!canReorderRight}
                    onPress={() =>
                      selectedClipId &&
                      onReorderVideoClip?.(selectedClipId, 'right')
                    }
                    style={[
                      styles.reorderBtn,
                      !canReorderRight && styles.reorderBtnDisabled,
                    ]}>
                    <AppIcon
                      name="chevronRight"
                      size={13}
                      color={colors.textPrimary}
                    />
                  </Pressable>
                </View>
              ) : null}
            </View>

            <View style={styles.rightControlGroup}>
              {onQuickSplit ? (
                <Pressable
                  testID="timeline-quick-split"
                  accessibilityRole="button"
                  accessibilityLabel="Split clip at playhead"
                  onPress={() => {
                    triggerHapticSelection();
                    onQuickSplit();
                  }}
                  style={({ pressed }) => [
                    styles.splitClipPill,
                    pressed && styles.btnPressed,
                  ]}>
                  <AppIcon
                    name="scissors"
                    size={12}
                    color={colors.onSecondaryContainer}
                  />
                  <Text style={styles.splitClipText}>Split</Text>
                </Pressable>
              ) : null}

              <View style={styles.controlDivider} />

              <View style={styles.zoomGroup}>
                <Pressable
                  testID="timeline-zoom-out"
                  accessibilityRole="button"
                  accessibilityLabel="Zoom out timeline"
                  onPress={() => {
                    triggerHapticTick(30);
                    onZoomOut();
                  }}
                  style={({ pressed }) => [
                    styles.zoomBtn,
                    pressed && styles.btnPressed,
                  ]}>
                  <AppIcon name="zoomOut" size={13} color={colors.textPrimary} />
                </Pressable>
                <Text testID="timeline-zoom-label" style={styles.zoomLabel}>
                  {zoom.toFixed(1)}x
                </Text>
                <Pressable
                  testID="timeline-zoom-in"
                  accessibilityRole="button"
                  accessibilityLabel="Zoom in timeline"
                  onPress={() => {
                    triggerHapticTick(30);
                    onZoomIn();
                  }}
                  style={({ pressed }) => [
                    styles.zoomBtn,
                    pressed && styles.btnPressed,
                  ]}>
                  <AppIcon name="zoomIn" size={13} color={colors.textPrimary} />
                </Pressable>
              </View>
            </View>
          </ScrollView>
        )}
      </View>

      {/* Expandable / Collapsible Multi-Track Seek Bar Stage (vertically scrollable when >1 audio track on compact screens) */}
      <Animated.View
        pointerEvents={isExpanded ? 'auto' : 'none'}
        style={[styles.collapsibleStage, stageAnimatedStyle]}>
        <ScrollView
          scrollEnabled={needsVerticalTrackScroll}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled>
        <View style={styles.stageRow}>
            {/* Fixed Left Studio Track Rail (pixel-aligned to ruler & lanes) */}
            <View style={styles.rail}>
              <View style={styles.railRulerSpacer}>
                <AppIcon name="clock" size={11} color={colors.textMuted} />
              </View>
              <View
                style={[
                  styles.railCell,
                  styles.railV1,
                  styles.railV1Column,
                  selectedTrackType === 'video' && styles.railCellSelected,
                ]}>
                <View
                  style={[
                    styles.railAccent,
                    styles.railAccentV1,
                    selectedTrackType === 'video' && styles.railAccentActive,
                  ]}
                />
                <Pressable
                  testID="timeline-rail-video"
                  accessibilityRole="button"
                  accessibilityLabel="Main video track"
                  accessibilityState={{ selected: selectedTrackType === 'video' }}
                  onPress={() => {
                    const first = mainVideoClips[0];
                    if (first) {
                      onSelectClip(first.id);
                    } else {
                      onAddVideoClip();
                    }
                  }}
                  style={({ pressed }) => [
                    styles.railV1TopBtn,
                    pressed && styles.railCellPressed,
                  ]}>
                  <AppIcon
                    name="film"
                    size={11}
                    color={
                      selectedTrackType === 'video'
                        ? colors.primary
                        : mainVideoClips.length > 0
                          ? colors.accent
                          : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.railCode,
                      selectedTrackType === 'video' && styles.railCodeActive,
                    ]}>
                    V1
                  </Text>
                </Pressable>
                {onToggleOriginalAudioMute ? (
                  <Pressable
                    testID="timeline-video-mute-toggle"
                    accessibilityRole="switch"
                    accessibilityState={{ checked: isOriginalAudioMuted }}
                    accessibilityLabel={
                      isOriginalAudioMuted
                        ? 'Enable original video audio'
                        : 'Disable original video audio'
                    }
                    hitSlop={4}
                    onPress={() => {
                      triggerHapticSelection();
                      onToggleOriginalAudioMute();
                    }}
                    style={({ pressed }) => [
                      styles.videoAudioToggleBtn,
                      isOriginalAudioMuted && styles.videoAudioToggleBtnMuted,
                      pressed && styles.btnPressed,
                    ]}>
                    <AppIcon
                      name={isOriginalAudioMuted ? 'volumeMute' : 'volume'}
                      size={10.5}
                      color={
                        isOriginalAudioMuted
                          ? colors.danger
                          : colors.textSecondary
                      }
                    />
                  </Pressable>
                ) : null}
                {mainVideoTrack?.isLocked ? (
                  <View
                    testID="timeline-rail-video-locked"
                    pointerEvents="none"
                    style={styles.railLockBadge}>
                    <AppIcon name="lock" size={8} color={colors.ochre} />
                  </View>
                ) : null}
              </View>
              <Pressable
                testID="timeline-rail-overlay"
                accessibilityRole="button"
                accessibilityLabel="Overlay and picture-in-picture track"
                accessibilityState={{ selected: selectedTrackType === 'overlay' }}
                onPress={() => {
                  const first = overlayTrack?.clips[0];
                  if (first) {
                    onSelectClip(first.id);
                  } else {
                    onAddOverlayClip();
                  }
                }}
                style={({ pressed }) => [
                  styles.railCell,
                  styles.railV2,
                  selectedTrackType === 'overlay' && styles.railCellSelected,
                  pressed && styles.railCellPressed,
                ]}>
                <View
                  style={[
                    styles.railAccent,
                    styles.railAccentV2,
                    selectedTrackType === 'overlay' && styles.railAccentActive,
                  ]}
                />
                <View style={styles.railIconStack}>
                  <AppIcon
                    name="layers"
                    size={12}
                    color={
                      selectedTrackType === 'overlay'
                        ? colors.primary
                        : (overlayTrack?.clips.length ?? 0) > 0
                          ? colors.textPrimary
                          : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.railCode,
                      selectedTrackType === 'overlay' && styles.railCodeActive,
                    ]}>
                    V2
                  </Text>
                </View>
                {overlayTrack?.isLocked ? (
                  <View pointerEvents="none" style={styles.railLockBadge}>
                    <AppIcon name="lock" size={8} color={colors.ochre} />
                  </View>
                ) : null}
              </Pressable>
              {displayAudioTracks.map((aTrack, audioIdx) => {
                const laneClips = aTrack?.clips ?? [];
                const hasLaneClips = laneClips.length > 0;
                const isSelectedLane =
                  selectedTrackType === 'audio' &&
                  (aTrack
                    ? laneClips.some(c => c.id === selectedClipId)
                    : audioIdx === 0);
                const targetDeleteClip =
                  laneClips.find(c => c.id === selectedClipId) ??
                  laneClips[laneClips.length - 1] ??
                  null;
                const canDeleteLaneClip = Boolean(
                  targetDeleteClip && onDeleteAudioClip && !aTrack?.isLocked,
                );

                return (
                  <View
                    key={aTrack?.id ?? `audio-rail-${audioIdx}`}
                    style={[
                      styles.railCell,
                      styles.railAudio,
                      canDeleteLaneClip && styles.railAudioColumn,
                      isSelectedLane && styles.railCellSelectedAudio,
                    ]}>
                    <View
                      style={[
                        styles.railAccent,
                        styles.railAccentAudio,
                        isSelectedLane && styles.railAccentActive,
                      ]}
                    />
                    <Pressable
                      testID={
                        audioIdx === 0
                          ? 'timeline-rail-audio'
                          : `timeline-rail-audio-${audioIdx}`
                      }
                      accessibilityRole="button"
                      accessibilityLabel={
                        aTrack ? `${aTrack.name} track` : 'Audio waveform track'
                      }
                      accessibilityState={{ selected: isSelectedLane }}
                      onPress={() => {
                        const first = laneClips[0] ?? addedAudioClips[0];
                        if (first) {
                          onSelectClip(first.id);
                        } else {
                          onAddAudioTrack();
                        }
                      }}
                      style={({ pressed }) => [
                        canDeleteLaneClip
                          ? styles.railAudioTopBtn
                          : styles.railAudioFullBtn,
                        pressed && styles.railCellPressed,
                      ]}>
                      <AppIcon
                        name="audio"
                        size={canDeleteLaneClip ? 10 : 12}
                        color={
                          isSelectedLane
                            ? colors.ochre
                            : hasLaneClips
                              ? colors.tertiary
                              : colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.railCode,
                          isSelectedLane && styles.railCodeAudioActive,
                        ]}>
                        A{audioIdx + 1}
                      </Text>
                    </Pressable>

                    {canDeleteLaneClip && targetDeleteClip ? (
                      <Pressable
                        testID={
                          audioIdx === 0
                            ? 'timeline-audio-delete'
                            : `timeline-audio-delete-${audioIdx}`
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${targetDeleteClip.displayName}`}
                        hitSlop={4}
                        onPress={() => {
                          triggerHapticImpact();
                          onDeleteAudioClip?.(targetDeleteClip.id);
                        }}
                        style={({ pressed }) => [
                          styles.audioDeleteRailBtn,
                          pressed && styles.btnPressed,
                        ]}>
                        <AppIcon name="trash" size={9.5} color={colors.danger} />
                      </Pressable>
                    ) : null}

                    {aTrack?.isLocked ? (
                      <View
                        testID={`timeline-rail-audio-locked-${audioIdx}`}
                        pointerEvents="none"
                        style={styles.railLockBadge}>
                        <AppIcon name="lock" size={8} color={colors.ochre} />
                      </View>
                    ) : null}
                  </View>
                );
              })}
              <Pressable
                testID="timeline-rail-text"
                accessibilityRole="button"
                accessibilityLabel="Text and subtitle track"
                accessibilityState={{ selected: selectedTrackType === 'text' }}
                onPress={() => {
                  const first = textTrack?.clips[0];
                  if (first) {
                    onSelectClip(first.id);
                  } else {
                    onAddTextTrack();
                  }
                }}
                style={({ pressed }) => [
                  styles.railCell,
                  styles.railText,
                  selectedTrackType === 'text' && styles.railCellSelected,
                  pressed && styles.railCellPressed,
                ]}>
                <View
                  style={[
                    styles.railAccent,
                    styles.railAccentText,
                    selectedTrackType === 'text' && styles.railAccentActive,
                  ]}
                />
                <View style={styles.railIconStack}>
                  <AppIcon
                    name="text"
                    size={11}
                    color={
                      selectedTrackType === 'text'
                        ? colors.primary
                        : (textTrack?.clips.length ?? 0) > 0
                          ? colors.accentText
                          : colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.railCode,
                      selectedTrackType === 'text' && styles.railCodeActive,
                    ]}>
                    T1
                  </Text>
                </View>
                {textTrack?.isLocked ? (
                  <View pointerEvents="none" style={styles.railLockBadge}>
                    <AppIcon name="lock" size={8} color={colors.ochre} />
                  </View>
                ) : null}
              </Pressable>
            </View>

          {/* Direct 60fps UI-Thread Scrubbable Multi-Track Canvas (native Gesture.Pan + Gesture.Pinch) */}
          <View style={styles.scrollWrap}>
            <GestureDetector gesture={composedCanvasGesture}>
              <View
                testID="timeline-scroll"
                style={styles.timelineViewport}>
                <Animated.View
                  style={[
                    styles.timelineCanvas,
                    { width: totalCanvasWidth },
                    canvasAnimatedStyle,
                  ]}>
                <Pressable
                  testID="timeline-ruler-pressable"
                  onPress={handleRulerPress}
                  style={styles.rulerWrap}>
                  <View pointerEvents="none">
                    <TimelineRuler
                      totalDurationMs={totalDurationMs}
                      pixelsPerSecond={pixelsPerSecond}
                      leadingInset={halfViewport}
                      trailingInset={halfViewport}
                      height={RULER_HEIGHT}
                    />
                  </View>
                  {selectionRangeMs &&
                  selectionRangeMs.endMs > selectionRangeMs.startMs ? (
                    <View
                      testID="timeline-selection-range-bar"
                      pointerEvents="none"
                      style={[
                        styles.selectionRangeBar,
                        selectedTrackType === 'audio' &&
                          styles.selectionRangeBarAudio,
                        {
                          left:
                            halfViewport +
                            (selectionRangeMs.startMs / 1000) * pixelsPerSecond,
                          width: Math.max(
                            6,
                            ((selectionRangeMs.endMs -
                              selectionRangeMs.startMs) /
                              1000) *
                              pixelsPerSecond,
                          ),
                        },
                      ]}>
                      <View style={styles.selectionRangeCapLeft} />
                      <View style={styles.selectionRangeCapRight} />
                    </View>
                  ) : null}
                </Pressable>

                {/* Track Lanes Stack with Subtle GPU-Composited Beat/Second Grid */}
                <View style={styles.lanesContainer}>
                  <Svg
                    pointerEvents="none"
                    width={totalCanvasWidth}
                    height={tracksTotalHeight}
                    style={styles.beatGridSvg}>
                    {gridLinePath ? (
                      <Path
                        d={gridLinePath}
                        stroke={colors.borderSubtle}
                        strokeOpacity={0.75}
                        strokeWidth={1}
                      />
                    ) : null}
                    {totalDurationMs > 0 ? (
                      <Line
                        x1={projectEndGridX}
                        y1={0}
                        x2={projectEndGridX}
                        y2={tracksTotalHeight}
                        stroke={colors.primary}
                        strokeOpacity={0.28}
                        strokeWidth={1.5}
                        strokeDasharray="3,3"
                      />
                    ) : null}
                  </Svg>

                {/* V1: Primary Video Track (independently draggable & resizable on shared timeline) */}
                <Pressable
                  onPress={() => onSelectClip(null)}
                  style={[
                    styles.laneV1,
                    selectedTrackType === 'video' && styles.laneV1Active,
                  ]}>
                  {(mainVideoTrack?.clips ?? []).map((clip, index) => (
                    <React.Fragment key={clip.id}>
                      <TimelineClipBlock
                        clip={clip}
                        pixelsPerSecond={pixelsPerSecond}
                        leadingInset={halfViewport}
                        isSelected={clip.id === selectedClipId}
                        isLocked={Boolean(mainVideoTrack?.isLocked)}
                        snapEnabled={snapEnabled}
                        snapTargetsMs={snapTargetsByClipId[clip.id]}
                        trackKind="video"
                        onSelect={onSelectClip}
                        onLongPress={onLongPressClip}
                        onInlineTrim={onInlineTrimClip}
                        onRepositionClip={onRepositionClip}
                        onGestureLockChange={handleGestureLockChange}
                        onLiveAdjustChange={setLiveAdjust}
                      />
                      {index > 0 && onPressTransitionSeam ? (
                        <Pressable
                          testID={`editor-timeline-seam-${clip.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit transition before ${clip.displayName}`}
                          onPress={() => onPressTransitionSeam(clip.id)}
                          style={[
                            styles.seamNode,
                            {
                              left:
                                halfViewport +
                                (clip.timelineStartMs / 1000) *
                                  pixelsPerSecond -
                                10,
                            },
                            clip.transitionIn && styles.seamNodeActive,
                            selectedTransitionClipId === clip.id &&
                              styles.seamNodeSelected,
                          ]}>
                          {clip.transitionIn ? (
                            <StudioGradient preset="accent" direction="diagonal" />
                          ) : null}
                          <View
                            style={[
                              styles.seamNodeDiamond,
                              clip.transitionIn && styles.seamNodeDiamondActive,
                            ]}
                          />
                        </Pressable>
                      ) : null}
                    </React.Fragment>
                  ))}
                  {(mainVideoTrack?.clips.length ?? 0) === 0 ? (
                    <Pressable
                      onPress={onAddVideoClip}
                      style={[
                        styles.emptyTrackPrompt,
                        { left: halfViewport, maxWidth: halfViewport - 12 },
                      ]}>
                      <AppIcon name="plus" size={12} color={colors.primary} />
                      <Text numberOfLines={1} style={styles.emptyTrackText}>
                        Add video or photo
                      </Text>
                    </Pressable>
                  ) : null}
                </Pressable>

                {/* V2: Secondary Video / Overlay Track */}
                <Pressable
                  onPress={() => onSelectClip(null)}
                  style={[
                    styles.laneV2,
                    selectedTrackType === 'overlay' && styles.laneV2Active,
                  ]}>
                  {(overlayTrack?.clips ?? []).map(clip => (
                    <TimelineClipBlock
                      key={clip.id}
                      clip={clip}
                      pixelsPerSecond={pixelsPerSecond}
                      leadingInset={halfViewport}
                      isSelected={clip.id === selectedClipId}
                      isLocked={Boolean(overlayTrack?.isLocked)}
                      snapEnabled={snapEnabled}
                      snapTargetsMs={snapTargetsByClipId[clip.id]}
                      trackKind="overlay"
                      onSelect={onSelectClip}
                      onLongPress={onLongPressClip}
                      onInlineTrim={onInlineTrimClip}
                      onRepositionClip={onRepositionClip}
                      onGestureLockChange={handleGestureLockChange}
                      onLiveAdjustChange={setLiveAdjust}
                    />
                  ))}
                  {(overlayTrack?.clips.length ?? 0) === 0 ? (
                    <Pressable
                      onPress={onAddOverlayClip}
                      style={[styles.emptySubtlePill, { left: halfViewport }]}>
                      <AppIcon name="layers" size={10.5} color={colors.secondary} />
                      <Text style={styles.emptySubtleText}>Add Overlay</Text>
                    </Pressable>
                  ) : null}
                </Pressable>

                {/* A1..An: Multi-Layer Audio Waveform Tracks (independently draggable & resizable on shared timeline) */}
                {displayAudioTracks.map((aTrack, audioIdx) => {
                  const laneClips = aTrack?.clips ?? [];
                  const isLaneActive =
                    selectedTrackType === 'audio' &&
                    (aTrack
                      ? aTrack.clips.some(c => c.id === selectedClipId)
                      : audioIdx === 0);
                  return (
                    <Pressable
                      key={aTrack?.id ?? `audio-lane-${audioIdx}`}
                      onPress={() => onSelectClip(null)}
                      style={[
                        styles.laneAudio,
                        isLaneActive && styles.laneAudioActive,
                      ]}>
                      {laneClips.map(clip => (
                        <TimelineClipBlock
                          key={`aud_${clip.id}`}
                          clip={clip}
                          pixelsPerSecond={pixelsPerSecond}
                          leadingInset={halfViewport}
                          isSelected={clip.id === selectedClipId}
                          isLocked={Boolean(aTrack?.isLocked)}
                          snapEnabled={snapEnabled}
                          snapTargetsMs={snapTargetsByClipId[clip.id]}
                          maxTimelineEndMs={videoTimelineEndMs}
                          trackKind="audio"
                          onSelect={onSelectClip}
                          onLongPress={onLongPressClip}
                          onInlineTrim={onInlineTrimClip}
                          onRepositionClip={onRepositionClip}
                          onGestureLockChange={handleGestureLockChange}
                          onLiveAdjustChange={setLiveAdjust}
                        />
                      ))}
                      {audioIdx === 0 && addedAudioClips.length === 0 ? (
                        <Pressable
                          testID="timeline-add-audio-pill"
                          onPress={onAddAudioTrack}
                          style={[
                            styles.emptySubtlePill,
                            styles.emptyAudioPill,
                            { left: halfViewport },
                          ]}>
                          <AppIcon name="audio" size={10.5} color={colors.ochre} />
                          <Text style={styles.emptyAudioText}>
                            Add Audio
                          </Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}

                {/* T1: Text & Subtitles Track */}
                <Pressable
                  onPress={() => onSelectClip(null)}
                  style={[
                    styles.laneText,
                    selectedTrackType === 'text' && styles.laneTextActive,
                  ]}>
                  {(textTrack?.clips ?? []).map(clip => (
                    <TimelineClipBlock
                      key={clip.id}
                      clip={clip}
                      pixelsPerSecond={pixelsPerSecond}
                      leadingInset={halfViewport}
                      isSelected={clip.id === selectedClipId}
                      isLocked={Boolean(textTrack?.isLocked)}
                      snapEnabled={snapEnabled}
                      snapTargetsMs={snapTargetsByClipId[clip.id]}
                      trackKind="text"
                      onSelect={onSelectClip}
                      onLongPress={onLongPressClip}
                      onInlineTrim={onInlineTrimClip}
                      onRepositionClip={onRepositionClip}
                      onGestureLockChange={handleGestureLockChange}
                      onLiveAdjustChange={setLiveAdjust}
                    />
                  ))}
                  {(textTrack?.clips.length ?? 0) === 0 ? (
                    <Pressable
                      onPress={onAddTextTrack}
                      style={[styles.emptySubtlePill, { left: halfViewport }]}>
                      <AppIcon name="text" size={10.5} color={colors.primary} />
                      <Text style={styles.emptySubtleText}>Add Text</Text>
                    </Pressable>
                  ) : null}
                </Pressable>
                </View>

                {/* Cross-Track Magnetic Sync Alignment Guide Line */}
                {liveAdjust?.snappedMs !== null &&
                liveAdjust?.snappedMs !== undefined ? (
                  <View
                    testID="timeline-sync-guide"
                    pointerEvents="none"
                    style={[
                      styles.syncGuideLine,
                      {
                        left:
                          halfViewport +
                          (liveAdjust.snappedMs / 1000) * pixelsPerSecond,
                      },
                    ]}
                  />
                ) : null}
              </Animated.View>
            </View>
            </GestureDetector>

            {/* Live Clip Drag / Resize Timing & Sync HUD Pill */}
            {liveAdjust ? (
              <View
                testID="timeline-adjust-hud"
                pointerEvents="none"
                style={styles.adjustHudPill}>
                <Text style={styles.adjustHudTrack}>
                  {liveAdjust.trackKind.toUpperCase()}
                </Text>
                <Text style={styles.adjustHudTime}>
                  {formatTimecode(liveAdjust.startMs)} →{' '}
                  {formatTimecode(liveAdjust.startMs + liveAdjust.durationMs)}
                </Text>
                <Text style={styles.adjustHudDur}>
                  ({formatTimecode(liveAdjust.durationMs)})
                </Text>
                {liveAdjust.snappedMs !== null ? (
                  <View style={styles.syncedChip}>
                    <Text style={styles.syncedChipText}>SYNC</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Centered Precision Studio Playhead Needle (directly draggable on UI thread) */}
            <GestureDetector gesture={playheadPanGesture}>
              <View
                testID="timeline-playhead-handle"
                style={[styles.playheadWrapper, { left: halfViewport - 14 }]}>
                {isScrubbingUi ? <LiveScrubTimeBadge /> : null}
                <Animated.View
                  pointerEvents="none"
                  style={[styles.playheadCrown, playheadHeadAnimatedStyle]}>
                  <Svg width={14} height={14} viewBox="0 0 14 14">
                    <Polygon
                      points="1,1 13,1 13,8 7,13.5 1,8"
                      fill={colors.ochre}
                      stroke="#FFFFFF"
                      strokeWidth={1.1}
                    />
                    <Line
                      x1={5}
                      y1={4.5}
                      x2={9}
                      y2={4.5}
                      stroke="#FFFFFF"
                      strokeOpacity={0.85}
                      strokeWidth={1.2}
                      strokeLinecap="round"
                    />
                  </Svg>
                </Animated.View>
                <View pointerEvents="none" style={styles.playheadLine}>
                  <StudioGradient preset="playheadLine" direction="vertical" />
                </View>
              </View>
            </GestureDetector>
          </View>
        </View>
        </ScrollView>
      </Animated.View>
      </View>
    </View>
  );
}

export const EditorTimeline = React.memo(EditorTimelineBase);

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingHorizontal: spacing.compact,
  },
  innerCard: {
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
    ...shadows.card,
  },
  controlsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.cardBackground,
    overflow: 'hidden',
  },
  controlsScroll: {
    flex: 1,
    minWidth: 0,
  },
  controlsScrollContent: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs + 2,
  },
  leftControlGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  rightControlGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  controlDivider: {
    width: 1,
    height: 14,
    backgroundColor: colors.border,
    marginHorizontal: 1,
  },
  aspectChip: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  aspectChipText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  splitClipPill: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  splitClipText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  collapseToggleBtn: {
    height: 24,
    minWidth: 24,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  collapseToggleBtnCollapsed: {
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: 8,
  },
  collapseToggleLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.accent,
  },
  miniScrubRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 4,
  },
  miniScrubWrap: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
    position: 'relative',
  },
  miniScrubTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfaceContainerHigh,
    overflow: 'hidden',
  },
  miniScrubFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: colors.ochre,
    overflow: 'hidden',
  },
  miniScrubThumb: {
    position: 'absolute',
    left: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.ochre,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    ...shadows.card,
  },
  miniTimecodeText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  collapsibleStage: {
    overflow: 'hidden',
  },
  reorderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radii.pill,
    paddingHorizontal: 2,
    height: 24,
  },
  reorderBtn: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtnDisabled: {
    opacity: 0.3,
  },
  addClipBtn: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radii.pill,
    paddingHorizontal: 2,
    height: 24,
  },
  zoomBtn: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.72,
  },
  zoomLabel: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.textSecondary,
    minWidth: 26,
    textAlign: 'center',
  },
  stageRow: {
    flexDirection: 'row',
  },
  rail: {
    width: RAIL_WIDTH,
    backgroundColor: colors.surfaceContainerLow,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  railRulerSpacer: {
    height: RULER_HEIGHT,
    backgroundColor: colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railCell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    position: 'relative',
  },
  railCellPressed: {
    backgroundColor: colors.surfaceGlass,
  },
  railIconStack: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  railAccent: {
    position: 'absolute',
    left: 0,
    top: 7,
    bottom: 7,
    width: 2.5,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    opacity: 0.5,
  },
  railAccentActive: {
    top: 3,
    bottom: 3,
    width: 3,
    opacity: 1,
  },
  railAccentV1: {
    backgroundColor: colors.primary,
  },
  railAccentV2: {
    backgroundColor: colors.secondary,
  },
  railAccentAudio: {
    backgroundColor: colors.ochre,
  },
  railAccentText: {
    backgroundColor: colors.primaryContainer,
  },
  railV1: {
    height: LANE_V1_H,
  },
  railV2: {
    height: LANE_V2_H,
  },
  railAudio: {
    height: LANE_A1_H,
  },
  railText: {
    height: LANE_T1_H,
  },
  railCode: {
    ...typography.mono,
    fontSize: 7.5,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.2,
  },
  railCodeActive: {
    color: colors.primary,
  },
  railCodeAudioActive: {
    color: colors.ochre,
  },
  scrollWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  timelineViewport: {
    flex: 1,
    overflow: 'hidden',
  },
  timelineCanvas: {
    flexShrink: 0,
  },
  lanesContainer: {
    position: 'relative',
  },
  beatGridSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 0,
  },
  laneV1: {
    height: LANE_V1_H,
    position: 'relative',
    backgroundColor: colors.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    justifyContent: 'center',
  },
  laneV1Active: {
    backgroundColor: 'rgba(0, 92, 85, 0.045)',
  },
  laneV2: {
    height: LANE_V2_H,
    position: 'relative',
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    justifyContent: 'center',
  },
  laneV2Active: {
    backgroundColor: 'rgba(0, 92, 85, 0.055)',
  },
  laneAudio: {
    height: LANE_A1_H,
    position: 'relative',
    backgroundColor: 'rgba(254, 243, 226, 0.36)',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  laneAudioActive: {
    backgroundColor: 'rgba(217, 119, 6, 0.08)',
  },
  laneText: {
    height: LANE_T1_H,
    position: 'relative',
    backgroundColor: colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    justifyContent: 'center',
  },
  laneTextActive: {
    backgroundColor: 'rgba(0, 92, 85, 0.06)',
  },
  emptyTrackPrompt: {
    position: 'absolute',
    height: 36,
    paddingHorizontal: 11,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  emptyTrackText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  seamNode: {
    position: 'absolute',
    top: (LANE_V1_H - 20) / 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.cardBackground,
    borderWidth: 1.5,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
    overflow: 'hidden',
    ...shadows.card,
  },
  seamNodeActive: {
    backgroundColor: colors.primary,
    borderColor: '#FFFFFF',
  },
  seamNodeDiamond: {
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: colors.textSecondary,
    transform: [{ rotate: '45deg' }],
  },
  seamNodeDiamondActive: {
    backgroundColor: '#FFFFFF',
  },
  emptySubtlePill: {
    position: 'absolute',
    height: 22,
    paddingHorizontal: 9,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  emptySubtleText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyAudioPill: {
    borderColor: colors.ochreBorder,
    backgroundColor: 'rgba(254, 243, 226, 0.72)',
  },
  emptyAudioText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.tertiary,
  },
  playheadWrapper: {
    position: 'absolute',
    top: 2,
    bottom: 0,
    width: 28,
    alignItems: 'center',
    zIndex: 10,
  },
  playheadCrown: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  playheadLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.ochre,
    marginTop: -2,
    overflow: 'hidden',
  },
  scrubBadge: {
    position: 'absolute',
    top: -20,
    minWidth: 62,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: radii.pill,
    backgroundColor: colors.ochre,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 12,
    overflow: 'hidden',
    ...shadows.card,
  },
  scrubBadgeText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  snapPill: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snapPillActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.accentBorder,
  },
  syncGuideLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.primary,
    zIndex: 18,
  },
  adjustHudPill: {
    position: 'absolute',
    top: 3,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(25, 28, 27, 0.92)',
    zIndex: 20,
    ...shadows.card,
  },
  adjustHudTrack: {
    ...typography.overline,
    fontSize: 8.5,
    color: '#A3FAEF',
  },
  adjustHudTime: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  adjustHudDur: {
    ...typography.mono,
    fontSize: 9.5,
    color: '#D8DBD8',
  },
  syncedChip: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  syncedChipText: {
    ...typography.overline,
    fontSize: 8,
    color: '#FFFFFF',
  },
  rulerWrap: {
    position: 'relative',
  },
  selectionRangeBar: {
    position: 'absolute',
    bottom: 0,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  selectionRangeBarAudio: {
    backgroundColor: colors.ochre,
  },
  selectionRangeCapLeft: {
    position: 'absolute',
    left: 0,
    top: -2,
    width: 2,
    height: 7,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  selectionRangeCapRight: {
    position: 'absolute',
    right: 0,
    top: -2,
    width: 2,
    height: 7,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  railCellSelected: {
    backgroundColor: colors.secondaryContainer,
  },
  railCellSelectedAudio: {
    backgroundColor: colors.ochreSoft,
  },
  railV1Column: {
    flexDirection: 'column',
    justifyContent: 'space-evenly',
    paddingVertical: 2,
  },
  railV1TopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 3,
    height: 18,
    borderRadius: 5,
  },
  videoAudioToggleBtn: {
    width: 26,
    height: 17,
    borderRadius: 5,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoAudioToggleBtnMuted: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  railAudioColumn: {
    flexDirection: 'column',
    justifyContent: 'space-evenly',
    paddingVertical: 1.5,
  },
  railAudioTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 3,
    height: 15,
    borderRadius: 4,
  },
  railAudioFullBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  audioDeleteRailBtn: {
    width: 26,
    height: 15,
    borderRadius: 4.5,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railLockBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: colors.ochreSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seamNodeSelected: {
    borderWidth: 2,
    borderColor: colors.ochre,
    transform: [{ scale: 1.18 }],
  },
});
