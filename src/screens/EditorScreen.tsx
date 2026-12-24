import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  AudioCatalogTrack,
  AudioLayerPlaybackSpec,
  AudioSourceMode,
  cleanupAudioClipResources,
  generateBeatMarkersForClip,
  getCachedCatalogTrackAudioUri,
  getOrExtractAudioWaveform,
  hasNativeCatalogAudioSynth,
  importLocalAudioClipPayload,
  resolvePlayableCatalogTrackUri,
  stopNativeAudioPreview,
  syncNativeAudioLayers,
} from '../features/audio';
import { getOrGenerateThumbnail } from '../features/media';
import {
  AddStickerPayload,
  ClipQuickMenu,
  ContextActionId,
  ContextInspectorPanel,
  EditorBottomToolbar,
  EditorPreviewArea,
  EditorToolId,
  EditorToolPanel,
  EditorTopBar,
  QuickAddFab,
  ToolbarElementContext,
} from '../features/editor';
import { EditorTimeline } from '../features/timeline';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  addAudioTrackClip,
  addStickerOverlay,
  addTextOverlay,
  attachClipMediaSourceUri,
  attachClipThumbnailUri,
  deleteClip,
  duplicateClip,
  extractAudioFromVideoClip,
  freezeFrameAtPlayhead,
  pasteClipAtPlayhead,
  redoTimeline,
  removeClipKeyframe,
  reorderVideoClip,
  repositionClipStart,
  rotateClipBy90,
  setAllVideoAudioMuted,
  setAudioClipBeatMarkers,
  syncAllTrackVolumes,
  setClipTransition,
  setClipVisualTreatment,
  splitClipAtPlayhead,
  toggleClipFlip,
  toggleClipMute,
  toggleClipReverse,
  toggleTrackLock,
  toggleTrackVisibility,
  trimClip,
  undoTimeline,
  updateAudioClipSettings,
  updateClipAnimation,
  updateClipChromaKey,
  updateClipColorGrading,
  updateClipCrop,
  updateClipMask,
  updateClipOpacity,
  updateClipPosition,
  updateClipScale,
  updateClipSpeed,
  updateClipSpeedRamp,
  updateClipTransform,
  updateClipVolume,
  updateProjectAspectRatio,
  updateProjectCanvasBackground,
  updateProjectFrameRate,
  updateTextOverlayClip,
  upsertClipKeyframe,
} from '../store/slices/projectsSlice';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { colors, spacing, typography } from '../theme';
import {
  AspectRatioPreset,
  CanvasBackground,
  ClipAnimation,
  ClipChromaKey,
  Keyframe,
  ClipMask,
  ColorGradingSettings,
  CropPreset,
  KeyframeProperty,
  SpeedRampPresetId,
  TextOverlayStyle,
  TimelineClip,
  Vec2,
} from '../types';
import {
  ASPECT_RATIO_PRESETS,
  evaluateClipKeyframes,
  generateId,
} from '../utils';

type Props = RootStackScreenProps<'Editor'>;

const EMPTY_CLIPS: TimelineClip[] = [];

export function EditorScreen({ navigation, route }: Props) {
  const { projectId } = route.params;
  const dispatch = useAppDispatch();
  const [isFocused, setIsFocused] = useState<boolean>(() =>
    typeof navigation.isFocused === 'function' ? navigation.isFocused() : true,
  );

  useEffect(() => {
    if (typeof navigation.addListener !== 'function') {
      return undefined;
    }
    const unsubFocus = navigation.addListener('focus', () => setIsFocused(true));
    const unsubBlur = navigation.addListener('blur', () => setIsFocused(false));
    return () => {
      unsubFocus();
      unsubBlur();
    };
  }, [navigation]);

  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const history = useAppSelector(
    state => state.projects.historyByProjectId[projectId],
  );

  const isPlaying = useEditorUiStore(state => state.isPlaying);
  const timelineZoom = useEditorUiStore(state => state.timelineZoom);
  const selectedClipId = useEditorUiStore(state => state.selectedClipId);
  const selectedTrackType = useEditorUiStore(state => state.selectedTrackType);
  const selectionRangeMs = useEditorUiStore(state => state.selectionRangeMs);
  const selectedTransitionClipId = useEditorUiStore(
    state => state.selectedTransitionClipId,
  );
  const copiedClip = useEditorUiStore(state => state.copiedClip);
  const setPlayheadMs = useEditorUiStore(state => state.setPlayheadMs);
  const setIsPlaying = useEditorUiStore(state => state.setIsPlaying);
  const setTimelineZoom = useEditorUiStore(state => state.setTimelineZoom);
  const setSelectedClipId = useEditorUiStore(state => state.setSelectedClipId);
  const setSelectionState = useEditorUiStore(state => state.setSelectionState);
  const setSelectionRangeMs = useEditorUiStore(
    state => state.setSelectionRangeMs,
  );
  const setSelectedTransitionClipId = useEditorUiStore(
    state => state.setSelectedTransitionClipId,
  );
  const setCopiedClip = useEditorUiStore(state => state.setCopiedClip);
  const resetTransientState = useEditorUiStore(
    state => state.resetTransientState,
  );

  const [activeTool, setActiveTool] = useState<EditorToolId | null>(null);
  const [editSubTab, setEditSubTab] = useState<'cut' | 'transform' | 'speed'>(
    'cut',
  );
  const [activeContextAction, setActiveContextAction] =
    useState<ContextActionId | null>(null);
  const [toolbarContextOverride, setToolbarContextOverride] =
    useState<ToolbarElementContext | null>(null);
  const [quickMenuClipId, setQuickMenuClipId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioNotice, setAudioNotice] = useState<{
    kind: 'added' | 'removed';
    label: string;
  } | null>(null);
  const [inlineEditClipId, setInlineEditClipId] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showAudioNotice = useCallback(
    (kind: 'added' | 'removed', label: string) => {
      setAudioNotice({ kind, label });
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = setTimeout(() => {
        setAudioNotice(null);
      }, 3800);
    },
    [],
  );

  const showRemovedAudioNotice = useCallback(
    (label: string) => showAudioNotice('removed', label),
    [showAudioNotice],
  );

  useEffect(
    () => () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    },
    [],
  );

  // Reset transient playhead/selection when opening a new project
  const hasInitializedVideoSelectionRef = useRef<string | null>(null);
  useEffect(() => {
    resetTransientState();
    hasInitializedVideoSelectionRef.current = null;
    return () => {
      resetTransientState();
      hasInitializedVideoSelectionRef.current = null;
    };
  }, [projectId, resetTransientState]);

  // Pause playback when navigating into a sub-studio so hardware decoders are freed
  useEffect(() => {
    if (!isFocused && useEditorUiStore.getState().isPlaying) {
      setIsPlaying(false);
    }
  }, [isFocused, setIsPlaying]);

  const totalDurationMs = project?.durationMs ?? 0;

  // Anchor playback clock to start wall-clock so readout, 60fps timeline glide, and ExoPlayer stay drift-free
  useEffect(() => {
    if (!isPlaying || !isFocused || totalDurationMs <= 0) {
      return;
    }

    const startWallMs = Date.now();
    const startPlayheadMs = useEditorUiStore.getState().playheadMs;
    const interval = setInterval(() => {
      const next = startPlayheadMs + (Date.now() - startWallMs);
      if (next >= totalDurationMs) {
        setPlayheadMs(0);
        setIsPlaying(false);
      } else {
        setPlayheadMs(next);
      }
    }, 80);

    return () => clearInterval(interval);
  }, [isFocused, isPlaying, setIsPlaying, setPlayheadMs, totalDurationMs]);

  const allClips = useMemo(
    () => project?.timeline.tracks.flatMap(track => track.clips) ?? EMPTY_CLIPS,
    [project],
  );

  const selectedClip: TimelineClip | null = useMemo(
    () => allClips.find(clip => clip.id === selectedClipId) ?? null,
    [allClips, selectedClipId],
  );

  const mainVideoTrack = useMemo(
    () => project?.timeline.tracks.find(t => t.type === 'video') ?? null,
    [project],
  );

  const mainVideoClips = useMemo(
    () => (mainVideoTrack?.isHidden ? EMPTY_CLIPS : mainVideoTrack?.clips ?? EMPTY_CLIPS),
    [mainVideoTrack],
  );

  const allVideoClipsForTransitions = useMemo(
    () => mainVideoTrack?.clips ?? EMPTY_CLIPS,
    [mainVideoTrack],
  );

  // Compute full video track duration span (independent of audio track length)
  const fullVideoRangeMs = useMemo(() => {
    if (allVideoClipsForTransitions.length === 0) {
      return null;
    }
    let minStart = Number.POSITIVE_INFINITY;
    let maxEnd = 0;
    for (const clip of allVideoClipsForTransitions) {
      if (clip.timelineStartMs < minStart) {
        minStart = clip.timelineStartMs;
      }
      const end = clip.timelineStartMs + clip.timelineDurationMs;
      if (end > maxEnd) {
        maxEnd = end;
      }
    }
    return {
      startMs: Number.isFinite(minStart) ? minStart : 0,
      endMs: maxEnd,
    };
  }, [allVideoClipsForTransitions]);

  // By default on project load (or when first video clip arrives), select ONLY the video track
  // with selection range spanning the full video duration, leaving the audio track unselected.
  useEffect(() => {
    if (
      !project ||
      allVideoClipsForTransitions.length === 0 ||
      !fullVideoRangeMs
    ) {
      return;
    }
    if (hasInitializedVideoSelectionRef.current === project.id) {
      return;
    }
    const firstVideoClip = allVideoClipsForTransitions[0];
    if (!firstVideoClip) {
      return;
    }
    hasInitializedVideoSelectionRef.current = project.id;
    setSelectionState({
      clipId: firstVideoClip.id,
      trackType: 'video',
      rangeMs: fullVideoRangeMs,
    });
  }, [
    allVideoClipsForTransitions,
    fullVideoRangeMs,
    project,
    setSelectionState,
  ]);

  // Keep active selectionRangeMs synced when the selected video or audio clip is trimmed/repositioned
  useEffect(() => {
    if (!selectedClipId || !selectedClip) {
      return;
    }
    const nextRange =
      selectedTrackType === 'video' &&
      allVideoClipsForTransitions.length > 1 &&
      fullVideoRangeMs &&
      selectedClip.id === allVideoClipsForTransitions[0]?.id &&
      selectionRangeMs &&
      selectionRangeMs.endMs === fullVideoRangeMs.endMs
        ? fullVideoRangeMs
        : {
            startMs: selectedClip.timelineStartMs,
            endMs:
              selectedClip.timelineStartMs + selectedClip.timelineDurationMs,
          };

    if (
      !selectionRangeMs ||
      selectionRangeMs.startMs !== nextRange.startMs ||
      selectionRangeMs.endMs !== nextRange.endMs
    ) {
      setSelectionRangeMs(nextRange);
    }
  }, [
    allVideoClipsForTransitions,
    fullVideoRangeMs,
    selectedClip,
    selectedClipId,
    selectedTrackType,
    selectionRangeMs,
    setSelectionRangeMs,
  ]);

  const handleSelectClip = useCallback(
    (clipId: string | null) => {
      setQuickMenuClipId(null);
      if (!clipId || !project) {
        setSelectionState({ clipId: null, trackType: null, rangeMs: null });
        return;
      }
      for (const track of project.timeline.tracks) {
        const found = track.clips.find(c => c.id === clipId);
        if (found) {
          setSelectionState({
            clipId: found.id,
            trackType: track.type,
            rangeMs: {
              startMs: found.timelineStartMs,
              endMs: found.timelineStartMs + found.timelineDurationMs,
            },
          });
          return;
        }
      }
      setSelectedClipId(clipId);
    },
    [project, setSelectedClipId, setSelectionState],
  );

  const handleLongPressClip = useCallback(
    (clipId: string) => {
      handleSelectClip(clipId);
      setQuickMenuClipId(clipId);
    },
    [handleSelectClip],
  );

  // Boundary-only selectors: honestly reflects gaps when a video clip is repositioned forward on the shared timeline
  const activeVideoClipId = useEditorUiStore(state => {
    if (mainVideoClips.length === 0) {
      return null;
    }
    const atPlayhead = mainVideoClips.find(
      clip =>
        state.playheadMs >= clip.timelineStartMs &&
        state.playheadMs < clip.timelineStartMs + clip.timelineDurationMs,
    );
    if (atPlayhead) {
      return atPlayhead.id;
    }
    const lastClip = mainVideoClips[mainVideoClips.length - 1];
    if (
      lastClip &&
      state.playheadMs === lastClip.timelineStartMs + lastClip.timelineDurationMs
    ) {
      return lastClip.id;
    }
    return null;
  });

  const activeVideoClip: TimelineClip | null = useMemo(
    () =>
      activeVideoClipId
        ? mainVideoClips.find(clip => clip.id === activeVideoClipId) ?? null
        : null,
    [activeVideoClipId, mainVideoClips],
  );

  const allOverlayClips = useMemo(() => {
    if (!project) {
      return EMPTY_CLIPS;
    }
    const items = project.timeline.tracks
      .filter(
        track =>
          !track.isHidden && (track.type === 'text' || track.type === 'overlay'),
      )
      .flatMap(track => track.clips)
      .filter(
        clip =>
          clip.type === 'text' ||
          clip.type === 'sticker' ||
          clip.type === 'image' ||
          clip.type === 'video',
      );
    return items.length > 0 ? items : EMPTY_CLIPS;
  }, [project]);

  const activeOverlayKey = useEditorUiStore(state => {
    if (allOverlayClips.length === 0) {
      return '';
    }
    let key = '';
    for (let i = 0; i < allOverlayClips.length; i += 1) {
      const clip = allOverlayClips[i]!;
      if (
        state.playheadMs >= clip.timelineStartMs &&
        state.playheadMs <= clip.timelineStartMs + clip.timelineDurationMs
      ) {
        key += key ? `,${clip.id}` : clip.id;
      }
    }
    return key;
  });

  const activeOverlays: TimelineClip[] = useMemo(() => {
    if (!activeOverlayKey) {
      return EMPTY_CLIPS;
    }
    const activeIds = new Set(activeOverlayKey.split(','));
    return allOverlayClips.filter(clip => activeIds.has(clip.id));
  }, [activeOverlayKey, allOverlayClips]);

  const audioTrackClips = useMemo(
    () =>
      project?.timeline.tracks
        .filter(t => t.type === 'audio')
        .flatMap(t => t.clips) ?? EMPTY_CLIPS,
    [project],
  );

  const playableAudioTrackClips = useMemo(
    () =>
      project?.timeline.tracks
        .filter(t => t.type === 'audio' && !t.isHidden && !t.isMuted)
        .flatMap(t => t.clips) ?? EMPTY_CLIPS,
    [project],
  );

  // Keep multi-layer audio track playback synced imperatively (speed + fade envelopes) without forcing EditorScreen re-renders
  useEffect(() => {
    if (!isFocused) {
      stopNativeAudioPreview();
      return undefined;
    }
    const syncAudioForMs = (currentMs: number) => {
      if (!isPlaying || playableAudioTrackClips.length === 0) {
        syncNativeAudioLayers([], false);
        return;
      }
      const activeLayers: AudioLayerPlaybackSpec[] = [];
      for (
        let i = 0;
        i < playableAudioTrackClips.length && activeLayers.length < 3;
        i += 1
      ) {
        const clip = playableAudioTrackClips[i]!;
        if (
          !clip.mediaSourceUri ||
          clip.isMuted ||
          clip.volume <= 0 ||
          currentMs < clip.timelineStartMs ||
          currentMs >= clip.timelineStartMs + clip.timelineDurationMs
        ) {
          continue;
        }
        const elapsedInClip = currentMs - clip.timelineStartMs;
        const remainingInClip =
          clip.timelineStartMs + clip.timelineDurationMs - currentMs;
        let fadeGain = 1;
        if (clip.fadeInMs > 0 && elapsedInClip < clip.fadeInMs) {
          fadeGain = Math.min(fadeGain, Math.max(0, elapsedInClip / clip.fadeInMs));
        }
        if (clip.fadeOutMs > 0 && remainingInClip < clip.fadeOutMs) {
          fadeGain = Math.min(
            fadeGain,
            Math.max(0, remainingInClip / clip.fadeOutMs),
          );
        }
        const speed = Math.max(0.25, Math.min(4, clip.playbackSpeed || 1));
        const localMs = Math.max(
          0,
          clip.sourceStartMs + Math.round(elapsedInClip * speed),
        );
        const kfVolume = evaluateClipKeyframes(clip, elapsedInClip).volume;
        activeLayers.push({
          clipId: clip.id,
          uri: clip.mediaSourceUri,
          positionMs: localMs,
          volume: kfVolume * fadeGain,
          speed,
        });
      }
      syncNativeAudioLayers(activeLayers, activeLayers.length > 0);
    };

    syncAudioForMs(useEditorUiStore.getState().playheadMs);
    if (!isPlaying || playableAudioTrackClips.length === 0) {
      return undefined;
    }
    return useEditorUiStore.subscribe((state, prev) => {
      if (state.playheadMs !== prev.playheadMs) {
        syncAudioForMs(state.playheadMs);
      }
    });
  }, [isFocused, isPlaying, playableAudioTrackClips]);

  useEffect(() => () => stopNativeAudioPreview(), []);

  // Keep playhead safely clamped when clips are deleted or trimmed
  useEffect(() => {
    const current = useEditorUiStore.getState().playheadMs;
    if (totalDurationMs >= 0 && current > totalDurationMs) {
      setPlayheadMs(totalDurationMs);
    }
  }, [setPlayheadMs, totalDurationMs]);

  const targetClipForEdit = selectedClip ?? activeVideoClip;
  const targetClipRef = useRef<TimelineClip | null>(targetClipForEdit);
  targetClipRef.current = targetClipForEdit;

  const totalDurationRef = useRef(totalDurationMs);
  totalDurationRef.current = totalDurationMs;

  const handleBack = useCallback(() => navigation.goBack(), [navigation]);
  const handleUndo = useCallback(
    () => dispatch(undoTimeline({ projectId })),
    [dispatch, projectId],
  );
  const handleRedo = useCallback(
    () => dispatch(redoTimeline({ projectId })),
    [dispatch, projectId],
  );
  const handleExport = useCallback(
    () => navigation.navigate('Export', { projectId }),
    [navigation, projectId],
  );

  const handleTogglePlay = useCallback(() => {
    const duration = totalDurationRef.current;
    if (duration <= 0) {
      return;
    }
    const state = useEditorUiStore.getState();
    if (state.playheadMs >= duration) {
      setPlayheadMs(0);
    }
    setIsPlaying(!state.isPlaying);
  }, [setIsPlaying, setPlayheadMs]);

  const handleTransformOverlay = useCallback(
    (
      clipId: string,
      patch: {
        position?: Vec2;
        scale?: number;
        scaleX?: number;
        scaleY?: number;
        rotationDeg?: number;
        boxWidthNorm?: number;
      },
    ) => {
      dispatch(
        updateClipTransform({
          projectId,
          clipId,
          position: patch.position,
          scale: patch.scale,
          scaleX: patch.scaleX,
          scaleY: patch.scaleY,
          rotationDeg: patch.rotationDeg,
          boxWidthNorm: patch.boxWidthNorm,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleOpenInlineTextEdit = useCallback(
    (clipId: string) => {
      setActiveTool(null);
      setActiveContextAction(null);
      setSelectedClipId(clipId);
      setInlineEditClipId(clipId);
    },
    [setSelectedClipId],
  );

  const handleDeleteOverlayById = useCallback(
    (clipId: string) => {
      dispatch(deleteClip({ projectId, clipId }));
      if (useEditorUiStore.getState().selectedClipId === clipId) {
        setSelectedClipId(null);
      }
    },
    [dispatch, projectId, setSelectedClipId],
  );

  const handleToggleFullscreen = useCallback(
    () => setIsFullscreen(prev => !prev),
    [],
  );

  const handleAddMedia = useCallback(
    () =>
      navigation.navigate('MediaPicker', {
        projectId,
        mode: 'addMedia',
        initialTab: 'videos',
      }),
    [navigation, projectId],
  );

  const handleScrub = useCallback(
    (nextMs: number) => {
      if (useEditorUiStore.getState().isPlaying) {
        setIsPlaying(false);
      }
      setPlayheadMs(nextMs);
    },
    [setIsPlaying, setPlayheadMs],
  );

  const frameRateRef = useRef(project?.frameRate ?? 30);
  frameRateRef.current = project?.frameRate ?? 30;

  const handleStepFrame = useCallback(
    (direction: -1 | 1) => {
      const duration = totalDurationRef.current;
      if (duration <= 0) {
        return;
      }
      const state = useEditorUiStore.getState();
      if (state.isPlaying) {
        setIsPlaying(false);
      }
      const frameMs = Math.round(1000 / Math.max(24, frameRateRef.current));
      const next = Math.max(
        0,
        Math.min(duration, state.playheadMs + direction * frameMs),
      );
      setPlayheadMs(next);
    },
    [setIsPlaying, setPlayheadMs],
  );

  const handleZoomIn = useCallback(() => {
    const current = useEditorUiStore.getState().timelineZoom;
    setTimelineZoom(Math.min(6, Number((current + 0.5).toFixed(1))));
  }, [setTimelineZoom]);

  const handleZoomOut = useCallback(() => {
    const current = useEditorUiStore.getState().timelineZoom;
    setTimelineZoom(Math.max(0.5, Number((current - 0.5).toFixed(1))));
  }, [setTimelineZoom]);

  const handleInlineTrimClip = useCallback(
    (clipId: string, edge: 'start' | 'end', deltaMs: number) => {
      dispatch(trimClip({ projectId, clipId, edge, deltaMs }));
    },
    [dispatch, projectId],
  );

  const handleRepositionClip = useCallback(
    (clipId: string, nextStartMs: number) => {
      dispatch(
        repositionClipStart({
          projectId,
          clipId,
          timelineStartMs: nextStartMs,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleReorderVideoClip = useCallback(
    (clipId: string, direction: 'left' | 'right') => {
      dispatch(reorderVideoClip({ projectId, clipId, direction }));
    },
    [dispatch, projectId],
  );

  const handleAddOverlayTool = useCallback(() => {
    setActiveTool('stickers');
  }, []);
  const handleAddAudioTool = useCallback(() => {
    setActiveTool('audio');
  }, []);
  const handleAddTextTool = useCallback(() => {
    setActiveTool('text');
  }, []);
  // Clear manual toolbar overrides whenever user selects a different timeline element
  useEffect(() => {
    setToolbarContextOverride(null);
    setActiveContextAction(null);
  }, [selectedClipId]);

  const selectedTransitionClip: TimelineClip | null = useMemo(
    () =>
      selectedTransitionClipId
        ? allVideoClipsForTransitions.find(
            c => c.id === selectedTransitionClipId,
          ) ?? null
        : null,
    [allVideoClipsForTransitions, selectedTransitionClipId],
  );

  const elementContext: ToolbarElementContext = useMemo(() => {
    if (toolbarContextOverride) {
      return toolbarContextOverride;
    }
    if (selectedTransitionClip) {
      return 'transition';
    }
    if (activeTool === 'effects' || activeTool === 'filters') {
      return 'fx';
    }
    if (selectedClip) {
      if (selectedClip.type === 'audio' || selectedTrackType === 'audio') {
        return 'audio';
      }
      if (selectedClip.type === 'text' || selectedTrackType === 'text') {
        return 'text';
      }
      if (
        selectedClip.type === 'sticker' ||
        selectedTrackType === 'overlay'
      ) {
        return 'overlay';
      }
      if (selectedTrackType === 'video' || selectedClip.type === 'video' || selectedClip.type === 'image') {
        return 'video';
      }
    }
    if (selectedTrackType === 'video') {
      return 'video';
    }
    return 'all';
  }, [
    activeTool,
    selectedClip,
    selectedTrackType,
    selectedTransitionClip,
    toolbarContextOverride,
  ]);

  const handleCloseTool = useCallback(() => {
    setActiveTool(null);
    setActiveContextAction(null);
    setToolbarContextOverride(null);
    setSelectedTransitionClipId(null);
  }, [setSelectedTransitionClipId]);

  const handleSelectTool = useCallback(
    (tool: EditorToolId) => {
      setActiveContextAction(null);
      setSelectedTransitionClipId(null);
      setQuickMenuClipId(null);
      if (tool === 'edit') {
        setEditSubTab('cut');
      }
      if (tool === 'effects' || tool === 'filters') {
        setToolbarContextOverride(prev => (prev === 'fx' ? null : 'fx'));
      } else {
        setToolbarContextOverride(null);
      }
      setActiveTool(prev => (prev === tool ? null : tool));
    },
    [setSelectedTransitionClipId],
  );

  const handlePressContextBack = useCallback(() => {
    setActiveContextAction(null);
    setActiveTool(null);
    setSelectedTransitionClipId(null);
    setQuickMenuClipId(null);
    setToolbarContextOverride('all');
  }, [setSelectedTransitionClipId]);

  const handleUpdateSelectedTextStyle = useCallback(
    (patch: Partial<TextOverlayStyle>) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          updateTextOverlayClip({
            projectId,
            clipId: clip.id,
            textStyle: patch,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleSelectAudioFx = useCallback(
    (presetId: string) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'audiofx',
            presetId,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleChangeFxIntensity = useCallback(
    (intensity: number) => {
      const clip = targetClipRef.current;
      if (!clip) {
        return;
      }
      const existingEffect = clip.effects.find(e =>
        e.type.startsWith('effect:'),
      );
      const existingFilter = clip.effects.find(e =>
        e.type.startsWith('filter:'),
      );
      if (existingEffect) {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'effect',
            presetId: existingEffect.type.replace('effect:', ''),
            intensity,
          }),
        );
      } else if (existingFilter) {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'filter',
            presetId: existingFilter.type.replace('filter:', ''),
            intensity,
          }),
        );
      } else {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'filter',
            presetId: 'cinematic_teal',
            intensity,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleSelectContextAction = useCallback(
    (action: ContextActionId) => {
      setQuickMenuClipId(null);
      // Video context tools route cleanly into the dedicated modal or instant action
      if (action === 'video-trim') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setEditSubTab('cut');
        setActiveTool(prev =>
          prev === 'edit' && editSubTab === 'cut' ? null : 'edit',
        );
        return;
      }
      if (action === 'video-split') {
        const clip = targetClipRef.current;
        if (clip) {
          dispatch(
            splitClipAtPlayhead({
              projectId,
              clipId: clip.id,
              playheadMs: useEditorUiStore.getState().playheadMs,
            }),
          );
        }
        setActiveContextAction(null);
        return;
      }
      if (action === 'video-crop') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setEditSubTab('transform');
        setActiveTool('edit');
        return;
      }
      if (action === 'video-speed') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setEditSubTab('speed');
        setActiveTool('edit');
        return;
      }
      if (action === 'video-volume') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setActiveTool(prev => (prev === 'audio' ? null : 'audio'));
        return;
      }
      if (action === 'video-filters') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setToolbarContextOverride('fx');
        setActiveTool('filters');
        return;
      }
      if (action === 'video-transitions') {
        setActiveContextAction(prev => (prev === action ? null : action));
        setActiveTool(prev =>
          prev === 'transitions' ? null : 'transitions',
        );
        return;
      }
      if (action === 'audio-mute') {
        const clip = targetClipRef.current;
        if (clip) {
          dispatch(toggleClipMute({ projectId, clipId: clip.id }));
        }
        return;
      }
      if (action === 'audio-split') {
        const clip = targetClipRef.current;
        if (clip) {
          dispatch(
            splitClipAtPlayhead({
              projectId,
              clipId: clip.id,
              playheadMs: useEditorUiStore.getState().playheadMs,
            }),
          );
        }
        setActiveContextAction(null);
        return;
      }
      if (action === 'video-copy' || action === 'audio-copy') {
        const clip = targetClipRef.current;
        if (clip) {
          setCopiedClip(clip);
        }
        return;
      }
      if (action === 'video-paste') {
        const clipToPaste = useEditorUiStore.getState().copiedClip;
        if (clipToPaste) {
          dispatch(
            pasteClipAtPlayhead({
              projectId,
              clip: clipToPaste,
              playheadMs: useEditorUiStore.getState().playheadMs,
            }),
          );
        }
        return;
      }
      if (action === 'text-duplicate' || action === 'overlay-duplicate') {
        const clip = targetClipRef.current;
        if (clip) {
          dispatch(duplicateClip({ projectId, clipId: clip.id }));
        }
        return;
      }
      if (
        action === 'video-delete' ||
        action === 'audio-delete' ||
        action === 'text-delete' ||
        action === 'overlay-delete'
      ) {
        const clip = targetClipRef.current;
        if (clip) {
          if (clip.type === 'audio') {
            cleanupAudioClipResources(clip.id, clip.mediaSourceUri);
            showRemovedAudioNotice(clip.displayName);
          }
          dispatch(deleteClip({ projectId, clipId: clip.id }));
          setSelectedClipId(null);
        }
        setActiveContextAction(null);
        return;
      }
      if (action === 'transition-apply-all') {
        const seamClip =
          allVideoClipsRef.current.find(
            c => c.id === useEditorUiStore.getState().selectedTransitionClipId,
          ) ?? allVideoClipsRef.current[1];
        if (seamClip) {
          dispatch(
            setClipTransition({
              projectId,
              clipId: seamClip.id,
              transitionType: seamClip.transitionIn?.type ?? 'fade',
              durationMs: seamClip.transitionIn?.durationMs ?? 700,
              applyToAll: true,
            }),
          );
        }
        return;
      }
      if (action === 'transition-studio') {
        navigation.navigate('Transitions', {
          projectId,
          targetClipId:
            useEditorUiStore.getState().selectedTransitionClipId ?? undefined,
        });
        return;
      }

      // All Audio / Text / Overlay / FX / Transition inspector actions open the focused ContextInspectorPanel modal
      setActiveTool(null);
      setActiveContextAction(prev => (prev === action ? null : action));
    },
    [
      dispatch,
      editSubTab,
      navigation,
      projectId,
      setCopiedClip,
      setSelectedClipId,
      showRemovedAudioNotice,
    ],
  );

  const handlePressTransitionSeam = useCallback(
    (incomingClipId: string) => {
      setToolbarContextOverride(null);
      setActiveTool(null);
      setQuickMenuClipId(null);
      setSelectedTransitionClipId(incomingClipId);
      setActiveContextAction('transition-preset');
    },
    [setSelectedTransitionClipId],
  );

  const handleOpenPrecisionTrim = useCallback(
    () =>
      navigation.navigate('TrimSplit', {
        projectId,
        clipId: targetClipRef.current?.id,
      }),
    [navigation, projectId],
  );

  const handleSplit = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(
        splitClipAtPlayhead({
          projectId,
          clipId: clip.id,
          playheadMs: useEditorUiStore.getState().playheadMs,
        }),
      );
    }
  }, [dispatch, projectId]);

  const handleTrimEnd = useCallback(
    (deltaMs: number) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          trimClip({
            projectId,
            clipId: clip.id,
            edge: 'end',
            deltaMs,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleChangeSpeed = useCallback(
    (speed: number) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          updateClipSpeed({
            projectId,
            clipId: clip.id,
            speed,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleSelectSpeedRamp = useCallback(
    (speedRamp: SpeedRampPresetId) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          updateClipSpeedRamp({
            projectId,
            clipId: clip.id,
            speedRamp,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleFreezeFrame = useCallback(() => {
    const clip =
      targetClipRef.current?.type === 'video'
        ? targetClipRef.current
        : activeVideoClipRef.current;
    if (!clip || clip.type !== 'video') {
      return;
    }
    const playhead = useEditorUiStore.getState().playheadMs;
    const freezeClipId = generateId('frz');
    dispatch(
      freezeFrameAtPlayhead({
        projectId,
        clipId: clip.id,
        playheadMs: playhead,
        freezeClipId,
        freezeDurationMs: 2500,
        frameThumbnailUri: clip.thumbnailUri,
      }),
    );
    setSelectedClipId(freezeClipId);

    // Extract the exact source frame asynchronously so the freeze clip displays
    // the precise playhead frame rather than the clip's opening thumbnail.
    if (clip.mediaSourceUri) {
      const offsetMs = Math.max(0, playhead - clip.timelineStartMs);
      const sourceTimeMs = Math.max(
        clip.sourceStartMs,
        Math.min(
          clip.sourceEndMs,
          clip.sourceStartMs + Math.round(offsetMs * (clip.playbackSpeed || 1)),
        ),
      );
      getOrGenerateThumbnail(clip.mediaSourceUri, sourceTimeMs)
        .then(frameUri => {
          if (frameUri) {
            dispatch(
              attachClipThumbnailUri({
                projectId,
                clipId: freezeClipId,
                thumbnailUri: frameUri,
              }),
            );
          }
        })
        .catch(() => {});
    }
  }, [dispatch, projectId, setSelectedClipId]);

  const handleToggleBeatMarkers = useCallback(
    (audioClip: TimelineClip) => {
      if (audioClip.beatMarkersMs && audioClip.beatMarkersMs.length > 0) {
        dispatch(
          setAudioClipBeatMarkers({
            projectId,
            clipId: audioClip.id,
            beatMarkersMs: [],
          }),
        );
        return;
      }
      const applyBeats = (peaks?: number[]) => {
        const markers = generateBeatMarkersForClip(audioClip, peaks);
        dispatch(
          setAudioClipBeatMarkers({
            projectId,
            clipId: audioClip.id,
            beatMarkersMs: markers,
          }),
        );
      };
      if (audioClip.mediaSourceUri) {
        getOrExtractAudioWaveform(audioClip.mediaSourceUri, 64)
          .then(peaks => applyBeats(peaks))
          .catch(() => applyBeats());
      } else {
        applyBeats();
      }
    },
    [dispatch, projectId],
  );

  const handleRotate = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(rotateClipBy90({ projectId, clipId: clip.id }));
    }
  }, [dispatch, projectId]);

  const handleDuplicate = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(duplicateClip({ projectId, clipId: clip.id }));
    }
  }, [dispatch, projectId]);

  const handleDelete = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      if (clip.type === 'audio') {
        cleanupAudioClipResources(clip.id, clip.mediaSourceUri);
        showRemovedAudioNotice(clip.displayName);
      }
      dispatch(deleteClip({ projectId, clipId: clip.id }));
      setSelectedClipId(null);
    }
  }, [dispatch, projectId, setSelectedClipId, showRemovedAudioNotice]);

  const activeVideoClipRef = useRef<TimelineClip | null>(activeVideoClip);
  activeVideoClipRef.current = activeVideoClip;

  const allVideoClipsRef = useRef<TimelineClip[]>(allVideoClipsForTransitions);
  allVideoClipsRef.current = allVideoClipsForTransitions;

  const audioTrackClipsRef = useRef<TimelineClip[]>(audioTrackClips);
  audioTrackClipsRef.current = audioTrackClips;

  const handleToggleOriginalMute = useCallback(() => {
    const vidClips = allVideoClipsRef.current;
    if (vidClips.length === 0) {
      return;
    }
    const allMuted = vidClips.every(clip => clip.isMuted);
    dispatch(
      setAllVideoAudioMuted({
        projectId,
        muted: !allMuted,
      }),
    );
  }, [dispatch, projectId]);

  const handleExtractOriginalAudio = useCallback(() => {
    const vidClip = activeVideoClipRef.current;
    if (!vidClip) {
      return;
    }
    dispatch(
      extractAudioFromVideoClip({
        projectId,
        videoClipId: vidClip.id,
      }),
    );
    showAudioNotice('added', `${vidClip.displayName} Audio`);
  }, [dispatch, projectId, showAudioNotice]);

  const handleToggleAudioClipMute = useCallback(
    (clipId: string) => {
      dispatch(toggleClipMute({ projectId, clipId }));
    },
    [dispatch, projectId],
  );

  const handleChangeAudioClipVolume = useCallback(
    (clipId: string, volume: number) => {
      dispatch(updateClipVolume({ projectId, clipId, volume }));
    },
    [dispatch, projectId],
  );

  const handleSyncAllTrackVolumes = useCallback(
    (volume: number) => {
      dispatch(syncAllTrackVolumes({ projectId, volume }));
    },
    [dispatch, projectId],
  );

  const handleDeleteAudioClip = useCallback(
    (clipId: string) => {
      const target = audioTrackClipsRef.current.find(c => c.id === clipId);
      cleanupAudioClipResources(clipId, target?.mediaSourceUri);
      if (target) {
        showRemovedAudioNotice(target.displayName);
      }
      dispatch(deleteClip({ projectId, clipId }));
      if (useEditorUiStore.getState().selectedClipId === clipId) {
        setSelectedClipId(null);
      }
    },
    [dispatch, projectId, setSelectedClipId, showRemovedAudioNotice],
  );

  const handleOpenAudioStudio = useCallback(
    (initialMode: AudioSourceMode = 'music') => {
      setIsPlaying(false);
      stopNativeAudioPreview();
      setActiveTool(null);
      navigation.navigate('AudioEditor', { projectId, initialMode });
    },
    [navigation, projectId, setIsPlaying],
  );

  const handleAddAudioTrack = useCallback(() => {
    importLocalAudioClipPayload()
      .then(payload => {
        if (!payload) {
          return;
        }
        const clipId = generateId('aud');
        dispatch(
          addAudioTrackClip({
            projectId,
            clipId,
            title: payload.title,
            startMs: useEditorUiStore.getState().playheadMs,
            durationMs: payload.durationMs,
            sourceUri: payload.sourceUri,
          }),
        );
        setSelectedClipId(clipId);
        showAudioNotice('added', payload.title);
      })
      .catch(() => {
        handleOpenAudioStudio('music');
      });
  }, [
    dispatch,
    handleOpenAudioStudio,
    projectId,
    setSelectedClipId,
    showAudioNotice,
  ]);

  const handleQuickAddCatalogTrack = useCallback(
    (track: AudioCatalogTrack) => {
      const clipId = generateId('aud');
      const immediateUri = getCachedCatalogTrackAudioUri(track.id);
      const startMs = useEditorUiStore.getState().playheadMs;

      dispatch(
        addAudioTrackClip({
          projectId,
          clipId,
          title: track.title,
          startMs,
          durationMs: track.durationMs,
          sourceUri: immediateUri ?? null,
          sourceStartMs: 0,
          sourceEndMs: track.durationMs,
        }),
      );
      setSelectedClipId(clipId);
      showAudioNotice('added', track.title);

      if (!immediateUri && hasNativeCatalogAudioSynth()) {
        resolvePlayableCatalogTrackUri(track)
          .then(resolvedUri => {
            if (resolvedUri) {
              dispatch(
                attachClipMediaSourceUri({
                  projectId,
                  clipId,
                  sourceUri: resolvedUri,
                }),
              );
            }
          })
          .catch(() => {});
      }
    },
    [dispatch, projectId, setSelectedClipId, showAudioNotice],
  );

  const handleAddText = useCallback(
    (
      content: string,
      color: string,
      isCaption: boolean,
      fontFamily?: string,
      animation?: string,
      fontSize?: number,
    ) => {
      dispatch(
        addTextOverlay({
          projectId,
          content,
          startMs: useEditorUiStore.getState().playheadMs,
          color,
          isCaption,
          fontFamily,
          animation,
          fontSize,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleGenerateAutoCaptions = useCallback(() => {
    const spanMs = Math.max(6000, totalDurationRef.current);
    const cueLengthMs = 2500;
    const cueCount = Math.min(4, Math.max(2, Math.floor(spanMs / cueLengthMs)));
    for (let i = 0; i < cueCount; i += 1) {
      dispatch(
        addTextOverlay({
          projectId,
          content: `Caption cue ${i + 1}`,
          startMs: i * cueLengthMs,
          durationMs: cueLengthMs - 150,
          color: '#FFFFFF',
          isCaption: true,
        }),
      );
    }
  }, [dispatch, projectId]);

  const handleOpenTextStudio = useCallback(
    (mode: 'text' | 'captions') =>
      navigation.navigate('TextEditor', {
        projectId,
        initialMode: mode,
      }),
    [navigation, projectId],
  );

  const handleAddSticker = useCallback(
    (payload: AddStickerPayload) => {
      dispatch(
        addStickerOverlay({
          projectId,
          label: payload.label,
          startMs: useEditorUiStore.getState().playheadMs,
          category: payload.category,
          motion: payload.motion,
          backgroundColor: payload.backgroundColor,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleImportCustomOverlay = useCallback(() => {
    const activeThumb = activeVideoClipRef.current?.thumbnailUri ?? null;
    if (activeThumb) {
      dispatch(
        addStickerOverlay({
          projectId,
          label: 'PiP Overlay',
          startMs: useEditorUiStore.getState().playheadMs,
          category: 'custom',
          mediaSourceUri: activeThumb,
          thumbnailUri: activeThumb,
          position: { x: 0.25, y: -0.26 },
          scale: 0.42,
        }),
      );
      return;
    }
    navigation.navigate('MediaPicker', {
      projectId,
      mode: 'addMedia',
      initialTab: 'photos',
    });
  }, [dispatch, navigation, projectId]);

  const handleFlipHorizontal = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(
        toggleClipFlip({ projectId, clipId: clip.id, axis: 'horizontal' }),
      );
    }
  }, [dispatch, projectId]);

  const handleFlipVertical = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(
        toggleClipFlip({ projectId, clipId: clip.id, axis: 'vertical' }),
      );
    }
  }, [dispatch, projectId]);

  const handleChangeScale = useCallback(
    (scale: number) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipScale({ projectId, clipId: clip.id, scale }));
      }
    },
    [dispatch, projectId],
  );

  const handleSelectCrop = useCallback(
    (cropPreset: CropPreset) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipCrop({ projectId, clipId: clip.id, cropPreset }));
      }
    },
    [dispatch, projectId],
  );

  const handleToggleReverse = useCallback(() => {
    const clip = targetClipRef.current;
    if (clip) {
      dispatch(toggleClipReverse({ projectId, clipId: clip.id }));
    }
  }, [dispatch, projectId]);

  const handleChangeAudioClipFade = useCallback(
    (clipId: string, fadeInMs: number, fadeOutMs: number) => {
      dispatch(
        updateAudioClipSettings({ projectId, clipId, fadeInMs, fadeOutMs }),
      );
    },
    [dispatch, projectId],
  );

  const handleChangeColorGrading = useCallback(
    (patch: Partial<ColorGradingSettings>) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipColorGrading({ projectId, clipId: clip.id, patch }));
      }
    },
    [dispatch, projectId],
  );

  const handleChangeCanvasBackground = useCallback(
    (canvasBackground: CanvasBackground) => {
      dispatch(updateProjectCanvasBackground({ projectId, canvasBackground }));
    },
    [dispatch, projectId],
  );

  const handleApplyTransition = useCallback(
    (targetClipId: string, transitionType: string, durationMs: number) => {
      dispatch(
        setClipTransition({
          projectId,
          clipId: targetClipId,
          transitionType,
          durationMs,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleOpenTransitionsStudio = useCallback(
    (targetClipId?: string) =>
      navigation.navigate('Transitions', { projectId, targetClipId }),
    [navigation, projectId],
  );

  const handleUpdateAnimation = useCallback(
    (patch: Partial<ClipAnimation>) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipAnimation({ projectId, clipId: clip.id, patch }));
      }
    },
    [dispatch, projectId],
  );

  const handleAddKeyframe = useCallback(
    (
      property: KeyframeProperty,
      value: number,
      easing?: Keyframe['easing'],
    ) => {
      const clip = targetClipRef.current;
      if (clip) {
        const localMs = Math.max(
          0,
          useEditorUiStore.getState().playheadMs - clip.timelineStartMs,
        );
        dispatch(
          upsertClipKeyframe({
            projectId,
            clipId: clip.id,
            timeMs: localMs,
            property,
            value,
            easing,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleRemoveKeyframe = useCallback(
    (keyframeId: string) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          removeClipKeyframe({ projectId, clipId: clip.id, keyframeId }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleUpdateMask = useCallback(
    (mask: ClipMask) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipMask({ projectId, clipId: clip.id, mask }));
      }
    },
    [dispatch, projectId],
  );

  const handleUpdateChromaKey = useCallback(
    (chromaKey: ClipChromaKey) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          updateClipChromaKey({ projectId, clipId: clip.id, chromaKey }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleUpdateOpacity = useCallback(
    (opacity: number) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipOpacity({ projectId, clipId: clip.id, opacity }));
      }
    },
    [dispatch, projectId],
  );

  const handleSetPipPosition = useCallback(
    (position: Partial<Vec2>) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(updateClipPosition({ projectId, clipId: clip.id, position }));
      }
    },
    [dispatch, projectId],
  );

  const handleToggleTrackVisibility = useCallback(
    (trackId: string) => {
      dispatch(toggleTrackVisibility({ projectId, trackId }));
    },
    [dispatch, projectId],
  );

  const handleToggleTrackLock = useCallback(
    (trackId: string) => {
      dispatch(toggleTrackLock({ projectId, trackId }));
    },
    [dispatch, projectId],
  );

  const handleSelectEffect = useCallback(
    (presetId: string) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'effect',
            presetId,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleSelectFilter = useCallback(
    (presetId: string) => {
      const clip = targetClipRef.current;
      if (clip) {
        dispatch(
          setClipVisualTreatment({
            projectId,
            clipId: clip.id,
            category: 'filter',
            presetId,
          }),
        );
      }
    },
    [dispatch, projectId],
  );

  const handleOpenFiltersStudio = useCallback(
    (mode: 'filters' | 'effects') =>
      navigation.navigate('FiltersEffects', {
        projectId,
        clipId: targetClipRef.current?.id,
        initialMode: mode,
      }),
    [navigation, projectId],
  );

  const handleSelectAspectRatio = useCallback(
    (preset: AspectRatioPreset) => {
      const dims = ASPECT_RATIO_PRESETS[preset];
      dispatch(
        updateProjectAspectRatio({
          projectId,
          aspectRatio: preset,
          canvasWidth: dims.width,
          canvasHeight: dims.height,
        }),
      );
    },
    [dispatch, projectId],
  );

  const handleSelectFrameRate = useCallback(
    (fps: 30 | 60) => {
      dispatch(updateProjectFrameRate({ projectId, frameRate: fps }));
    },
    [dispatch, projectId],
  );

  if (!project) {
    return (
      <SafeAreaView style={styles.notFoundWrap} edges={['top', 'bottom']}>
        <Text style={styles.notFoundTitle}>Project not found</Text>
        <AppButton label="Back to Home" onPress={handleBack} />
      </SafeAreaView>
    );
  }

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;
  const quickMenuClip = quickMenuClipId
    ? allClips.find(c => c.id === quickMenuClipId) ?? null
    : null;
  const quickMenuTrack = quickMenuClip
    ? project.timeline.tracks.find(t => t.id === quickMenuClip.trackId) ?? null
    : null;
  const maxCanvasDim = Math.max(project.canvasWidth, project.canvasHeight);
  const resolutionLabel =
    maxCanvasDim >= 3840
      ? '4K'
      : maxCanvasDim >= 2560
        ? '2K'
        : maxCanvasDim >= 1920
          ? '1080p'
          : '720p';

  const isOriginalAudioMutedAll =
    allVideoClipsForTransitions.length > 0 &&
    allVideoClipsForTransitions.every(clip => clip.isMuted);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* 1. TOP HEADER */}
      <EditorTopBar
        projectName={project.name}
        aspectRatio={project.aspectRatio}
        frameRate={project.frameRate}
        canUndo={canUndo}
        canRedo={canRedo}
        canExport={totalDurationMs > 0}
        onPressBack={handleBack}
        onPressUndo={handleUndo}
        onPressRedo={handleRedo}
        onPressExport={handleExport}
      />

      {/* WORKSPACE BODY: Preview + Timeline remain anchored; Editing Tools open in centered Modals */}
      <View style={styles.workspaceBody}>
        {/* 2. VIDEO PREVIEW + FLOATING QUICK-ADD FAB */}
        <EditorPreviewArea
          isActive={isFocused}
          compact={false}
          stageOverlay={
            <QuickAddFab
              visible={!isFullscreen}
              onAddVideo={handleAddMedia}
              onAddAudio={handleAddAudioTool}
              onAddText={handleAddTextTool}
              onAddSticker={handleAddOverlayTool}
            />
          }
          aspectRatio={project.aspectRatio}
          resolutionLabel={resolutionLabel}
          canvasBackground={project.canvasBackground}
          activeVideoClip={activeVideoClip}
          activeOverlays={activeOverlays}
          selectedClipId={selectedClipId}
          totalDurationMs={totalDurationMs}
          isPlaying={isPlaying}
          isFullscreen={isFullscreen}
          isOriginalMuted={Boolean(activeVideoClip?.isMuted)}
          onToggleOriginalMute={handleToggleOriginalMute}
          onSelectOverlay={handleSelectClip}
          onTransformOverlay={handleTransformOverlay}
          onEditTextOverlay={handleOpenInlineTextEdit}
          onDeleteOverlay={handleDeleteOverlayById}
          onTogglePlay={handleTogglePlay}
          onToggleFullscreen={handleToggleFullscreen}
          onAddMedia={handleAddMedia}
          onStepFrame={handleStepFrame}
        />

        {/* LONG-PRESS CLIP CONTEXTUAL QUICK MENU */}
        <ClipQuickMenu
          clip={quickMenuClip}
          isTrackLocked={Boolean(quickMenuTrack?.isLocked)}
          onSplit={handleSplit}
          onCopy={() => {
            if (quickMenuClip) {
              setCopiedClip(quickMenuClip);
            }
          }}
          onDuplicate={handleDuplicate}
          onToggleMute={() => {
            if (quickMenuClip) {
              dispatch(toggleClipMute({ projectId, clipId: quickMenuClip.id }));
            }
          }}
          onToggleLock={() => {
            if (quickMenuTrack) {
              dispatch(
                toggleTrackLock({ projectId, trackId: quickMenuTrack.id }),
              );
            }
          }}
          onDelete={handleDelete}
          onClose={() => setQuickMenuClipId(null)}
        />

        {/* 3. MULTI-TRACK TIMELINE */}
        <EditorTimeline
          tracks={project.timeline.tracks}
          totalDurationMs={totalDurationMs}
          aspectRatio={project.aspectRatio}
          isPlaying={isPlaying}
          zoom={timelineZoom}
          selectedClipId={selectedClipId}
          selectedTrackType={selectedTrackType}
          selectionRangeMs={selectionRangeMs}
          selectedTransitionClipId={selectedTransitionClipId}
          isOriginalAudioMuted={isOriginalAudioMutedAll}
          onToggleOriginalAudioMute={handleToggleOriginalMute}
          onScrub={handleScrub}
          onSelectClip={handleSelectClip}
          onLongPressClip={handleLongPressClip}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onSetZoom={setTimelineZoom}
          onPressAspectRatio={() => {
            setActiveTool('canvas');
          }}
          onQuickSplit={handleSplit}
          onDeleteAudioClip={handleDeleteAudioClip}
          onInlineTrimClip={handleInlineTrimClip}
          onRepositionClip={handleRepositionClip}
          onReorderVideoClip={handleReorderVideoClip}
          onAddVideoClip={handleAddMedia}
          onAddOverlayClip={handleAddOverlayTool}
          onAddAudioTrack={handleAddAudioTool}
          onAddTextTrack={handleAddTextTool}
          onPressTransitionSeam={handlePressTransitionSeam}
        />

        {/* CONTEXT INSPECTOR & EDITING TOOL MODALS */}
        <ContextInspectorPanel
          action={activeContextAction}
          clip={selectedTransitionClip ?? targetClipForEdit}
          onClose={() => {
            setActiveContextAction(null);
            setSelectedTransitionClipId(null);
          }}
          onTrimClip={(edge, deltaMs) => {
            if (targetClipForEdit) {
              handleInlineTrimClip(targetClipForEdit.id, edge, deltaMs);
            }
          }}
          onChangeAudioVolume={volume => {
            if (targetClipForEdit) {
              handleChangeAudioClipVolume(targetClipForEdit.id, volume);
            }
          }}
          onChangeAudioFade={(fadeInMs, fadeOutMs) => {
            if (targetClipForEdit) {
              handleChangeAudioClipFade(
                targetClipForEdit.id,
                fadeInMs,
                fadeOutMs,
              );
            }
          }}
          onSelectAudioFx={handleSelectAudioFx}
          onUpdateTextStyle={handleUpdateSelectedTextStyle}
          onChangeScale={handleChangeScale}
          onRotate90={handleRotate}
          onChangeRotation={rotationDeg => {
            if (targetClipForEdit) {
              dispatch(
                updateClipTransform({
                  projectId,
                  clipId: targetClipForEdit.id,
                  rotationDeg,
                }),
              );
            }
          }}
          onChangeOpacity={handleUpdateOpacity}
          onChangePosition={handleSetPipPosition}
          onUpdateAnimation={handleUpdateAnimation}
          onChangeFxIntensity={handleChangeFxIntensity}
          onChangeColorGrading={handleChangeColorGrading}
          onApplyTransition={(transitionType, durationMs, applyToAll) => {
            const seam = selectedTransitionClip ?? allVideoClipsForTransitions[1];
            if (seam) {
              dispatch(
                setClipTransition({
                  projectId,
                  clipId: seam.id,
                  transitionType,
                  durationMs,
                  applyToAll,
                }),
              );
            }
          }}
        />

        <EditorToolPanel
          activeTool={activeTool}
          initialEditSubTab={editSubTab}
          selectedClip={targetClipForEdit}
          originalVideoClip={activeVideoClip}
          videoClips={allVideoClipsForTransitions}
          addedAudioClips={audioTrackClips}
          tracks={project.timeline.tracks}
          playheadMs={useEditorUiStore.getState().playheadMs}
          aspectRatio={project.aspectRatio}
          frameRate={project.frameRate}
          canvasBackground={
            project.canvasBackground ?? {
              mode: 'solid',
              color: '#111413',
              gradientColors: ['#005C55', '#173532'],
              blurAmount: 0,
            }
          }
          onClose={handleCloseTool}
          onOpenPrecisionTrim={handleOpenPrecisionTrim}
          onSplit={handleSplit}
          onFreezeFrame={handleFreezeFrame}
          onTrimEnd={handleTrimEnd}
          onChangeSpeed={handleChangeSpeed}
          onSelectSpeedRamp={handleSelectSpeedRamp}
          onRotate={handleRotate}
          onFlipHorizontal={handleFlipHorizontal}
          onFlipVertical={handleFlipVertical}
          onChangeScale={handleChangeScale}
          onSelectCrop={handleSelectCrop}
          onToggleReverse={handleToggleReverse}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          onExtractOriginalAudio={handleExtractOriginalAudio}
          onSelectAudioClip={handleSelectClip}
          onToggleAudioClipMute={handleToggleAudioClipMute}
          onChangeAudioClipVolume={handleChangeAudioClipVolume}
          onChangeAudioClipFade={handleChangeAudioClipFade}
          onDeleteAudioClip={handleDeleteAudioClip}
          onSyncAllTrackVolumes={handleSyncAllTrackVolumes}
          onToggleBeatMarkers={handleToggleBeatMarkers}
          onAddAudioTrack={handleAddAudioTrack}
          onQuickAddCatalogTrack={handleQuickAddCatalogTrack}
          onOpenAudioStudio={handleOpenAudioStudio}
          onAddText={handleAddText}
          onGenerateAutoCaptions={handleGenerateAutoCaptions}
          onOpenTextStudio={handleOpenTextStudio}
          onAddSticker={handleAddSticker}
          onImportCustomOverlay={handleImportCustomOverlay}
          onSelectEffect={handleSelectEffect}
          onSelectFilter={handleSelectFilter}
          onChangeColorGrading={handleChangeColorGrading}
          onOpenFiltersStudio={handleOpenFiltersStudio}
          onSelectAspectRatio={handleSelectAspectRatio}
          onSelectFrameRate={handleSelectFrameRate}
          onChangeCanvasBackground={handleChangeCanvasBackground}
          onApplyTransition={handleApplyTransition}
          onOpenTransitionsStudio={handleOpenTransitionsStudio}
          onUpdateAnimation={handleUpdateAnimation}
          onAddKeyframe={handleAddKeyframe}
          onRemoveKeyframe={handleRemoveKeyframe}
          onUpdateMask={handleUpdateMask}
          onUpdateChromaKey={handleUpdateChromaKey}
          onUpdateOpacity={handleUpdateOpacity}
          onAddPipOverlay={handleImportCustomOverlay}
          onSetPipPosition={handleSetPipPosition}
          onSetPipScale={handleChangeScale}
          onSelectLayerClip={handleSelectClip}
          onToggleTrackVisibility={handleToggleTrackVisibility}
          onToggleTrackLock={handleToggleTrackLock}
        />
      </View>

      {audioNotice ? (
        <View
          style={styles.undoToast}
          testID={
            audioNotice.kind === 'removed'
              ? 'editor-audio-removed-toast'
              : 'editor-audio-added-toast'
          }>
          <AppIcon
            name={audioNotice.kind === 'removed' ? 'trash' : 'check'}
            size={13}
            color={
              audioNotice.kind === 'removed' ? colors.danger : colors.success
            }
          />
          <Text numberOfLines={1} style={styles.undoToastText}>
            {audioNotice.kind === 'removed'
              ? `Removed "${audioNotice.label}"`
              : `Added "${audioNotice.label}" to timeline`}
          </Text>
          <Pressable
            testID={
              audioNotice.kind === 'removed'
                ? 'editor-audio-removed-undo'
                : 'editor-audio-added-undo'
            }
            onPress={() => {
              handleUndo();
              setAudioNotice(null);
            }}
            style={styles.undoToastBtn}>
            <Text style={styles.undoToastBtnText}>Undo</Text>
          </Pressable>
        </View>
      ) : null}

      {/* INLINE ON-CANVAS TEXT EDIT BAR (triggered by double-tap or Edit button on canvas text) */}
      {(() => {
        const inlineClip = inlineEditClipId
          ? allClips.find(c => c.id === inlineEditClipId) ?? null
          : null;
        if (!inlineClip || !inlineClip.textStyle) {
          return null;
        }
        return (
          <View testID="inline-text-edit-bar" style={styles.inlineTextEditBar}>
            <AppIcon name="edit" size={14} color={colors.primary} />
            <TextInput
              testID="inline-text-edit-input"
              autoFocus
              multiline
              value={inlineClip.textStyle.content}
              onChangeText={content =>
                dispatch(
                  updateTextOverlayClip({
                    projectId,
                    clipId: inlineClip.id,
                    textStyle: { content },
                  }),
                )
              }
              placeholder="Edit on-canvas text..."
              placeholderTextColor={colors.textMuted}
              style={styles.inlineTextEditInput}
            />
            <Pressable
              testID="inline-text-edit-done"
              accessibilityRole="button"
              accessibilityLabel="Done editing text"
              onPress={() => setInlineEditClipId(null)}
              style={styles.inlineTextEditDoneBtn}>
              <Text style={styles.inlineTextEditDoneText}>Done</Text>
            </Pressable>
          </View>
        );
      })()}

      {/* 4. DYNAMIC CONTEXT-AWARE FIXED BOTTOM TOOLBAR */}
      <EditorBottomToolbar
        activeTool={activeTool}
        elementContext={elementContext}
        activeContextAction={activeContextAction}
        isSelectedAudioMuted={Boolean(
          selectedClip?.type === 'audio' && selectedClip.isMuted,
        )}
        hasCopiedClip={Boolean(copiedClip)}
        hasSelectedClip={Boolean(targetClipForEdit)}
        onSelectTool={handleSelectTool}
        onSelectContextAction={handleSelectContextAction}
        onPressDeleteSelected={handleDelete}
        onPressContextBack={handlePressContextBack}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  workspaceBody: {
    flex: 1,
    position: 'relative',
  },
  notFoundWrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  notFoundTitle: {
    ...typography.heading,
    color: colors.textPrimary,
  },
  undoToast: {
    marginHorizontal: spacing.md,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.elevatedSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  undoToastText: {
    flex: 1,
    ...typography.caption,
    fontSize: 12,
    color: colors.textPrimary,
  },
  undoToastBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  undoToastBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
  },
  inlineTextEditBar: {
    marginHorizontal: spacing.md,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: colors.cardBackground,
    borderWidth: 1.5,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineTextEditInput: {
    flex: 1,
    minHeight: 32,
    maxHeight: 84,
    paddingVertical: 4,
    paddingHorizontal: 6,
    color: colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  inlineTextEditDoneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  inlineTextEditDoneText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
