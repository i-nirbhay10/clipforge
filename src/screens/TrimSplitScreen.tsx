import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  PrecisionTrimTimeline,
  TrimActionBar,
  TrimDragEdge,
  TrimSplitPreview,
  TrimTransportBar,
} from '../features/trimSplit';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  deleteClip,
  duplicateClip,
  redoTimeline,
  setClipTrimRange,
  splitClipAtPlayhead,
  undoTimeline,
} from '../store/slices/projectsSlice';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'TrimSplit'>;

const MIN_SPLIT_MARGIN_MS = 400;

export function TrimSplitScreen({ navigation, route }: Props) {
  const { projectId, clipId: initialClipId } = route.params;
  const dispatch = useAppDispatch();

  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const history = useAppSelector(
    state => state.projects.historyByProjectId[projectId],
  );

  const videoClips = useMemo(
    () =>
      project?.timeline.tracks.find(track => track.type === 'video')?.clips ??
      [],
    [project],
  );

  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    initialClipId ?? videoClips[0]?.id ?? null,
  );

  // Ensure selectedClipId stays valid after delete/undo/split
  const activeClip = useMemo(() => {
    if (videoClips.length === 0) {
      return null;
    }
    return (
      videoClips.find(item => item.id === selectedClipId) ??
      videoClips[0] ??
      null
    );
  }, [selectedClipId, videoClips]);

  // Keep local draft trim handles in source-media ms for smooth zero-lag dragging
  const [trimStartMs, setTrimStartMs] = useState(
    activeClip?.sourceStartMs ?? 0,
  );
  const [trimEndMs, setTrimEndMs] = useState(activeClip?.sourceEndMs ?? 3000);
  const [maxSourceMs, setMaxSourceMs] = useState(
    Math.max(activeClip?.sourceEndMs ?? 3000, 1000),
  );
  const [playheadSourceMs, setPlayheadSourceMs] = useState(
    activeClip?.sourceStartMs ?? 0,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeDragEdge, setActiveDragEdge] = useState<TrimDragEdge>(null);

  const prevClipIdRef = useRef<string | null>(activeClip?.id ?? null);

  // Sync draft handles whenever the active clip or its committed Redux bounds change
  useEffect(() => {
    if (!activeClip) {
      prevClipIdRef.current = null;
      return;
    }
    const isSameClip = prevClipIdRef.current === activeClip.id;
    prevClipIdRef.current = activeClip.id;

    setTrimStartMs(activeClip.sourceStartMs);
    setTrimEndMs(activeClip.sourceEndMs);
    setMaxSourceMs(prev =>
      isSameClip
        ? Math.max(prev, activeClip.sourceEndMs, 1000)
        : Math.max(activeClip.sourceEndMs, 1000),
    );
    setPlayheadSourceMs(prev =>
      isSameClip &&
      prev >= activeClip.sourceStartMs &&
      prev <= activeClip.sourceEndMs
        ? prev
        : activeClip.sourceStartMs,
    );
    setIsPlaying(false);
  }, [activeClip]);

  const playheadSourceRef = useRef(playheadSourceMs);
  playheadSourceRef.current = playheadSourceMs;

  // Smooth playback clock bounded strictly inside [trimStartMs, trimEndMs]
  useEffect(() => {
    if (!isPlaying || !activeClip) {
      return;
    }
    let lastTick = Date.now();
    const speed = activeClip.playbackSpeed;
    const timer = setInterval(() => {
      const now = Date.now();
      const deltaMs = (now - lastTick) * speed;
      lastTick = now;

      const next = playheadSourceRef.current + deltaMs;
      if (next >= trimEndMs) {
        playheadSourceRef.current = trimStartMs;
        setPlayheadSourceMs(trimStartMs);
        setIsPlaying(false);
      } else {
        playheadSourceRef.current = next;
        setPlayheadSourceMs(next);
      }
    }, 80);

    return () => clearInterval(timer);
  }, [activeClip, isPlaying, trimEndMs, trimStartMs]);

  if (!project || !activeClip) {
    return (
      <SafeAreaView style={styles.emptyWrap} edges={['top', 'bottom']}>
        <Text style={styles.emptyTitle}>No video clip selected</Text>
        <Text style={styles.emptyBody}>
          Import a video clip into your timeline before opening Trim &amp; Split.
        </Text>
        <AppButton label="Back to Editor" onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const frameDurationMs = Math.max(16, Math.round(1000 / project.frameRate));
  const selectedDurationMs = Math.max(
    0,
    Math.round((trimEndMs - trimStartMs) / activeClip.playbackSpeed),
  );
  const currentRelativeMs = Math.max(
    0,
    Math.round((playheadSourceMs - trimStartMs) / activeClip.playbackSpeed),
  );
  const hasPendingTrim =
    Math.round(trimStartMs) !== activeClip.sourceStartMs ||
    Math.round(trimEndMs) !== activeClip.sourceEndMs;

  const canSplit =
    playheadSourceMs - trimStartMs >= MIN_SPLIT_MARGIN_MS &&
    trimEndMs - playheadSourceMs >= MIN_SPLIT_MARGIN_MS;

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;

  const commitTrimIfNeeded = () => {
    if (!hasPendingTrim) {
      return;
    }
    dispatch(
      setClipTrimRange({
        projectId: project.id,
        clipId: activeClip.id,
        sourceStartMs: trimStartMs,
        sourceEndMs: trimEndMs,
      }),
    );
  };

  const handleApplyTrim = () => {
    if (hasPendingTrim) {
      commitTrimIfNeeded();
      return;
    }
    // If handles aren't dragged yet, trim end cleanly to playhead when valid
    if (
      playheadSourceMs > trimStartMs + MIN_SPLIT_MARGIN_MS &&
      playheadSourceMs < trimEndMs
    ) {
      setTrimEndMs(playheadSourceMs);
      dispatch(
        setClipTrimRange({
          projectId: project.id,
          clipId: activeClip.id,
          sourceStartMs: trimStartMs,
          sourceEndMs: playheadSourceMs,
        }),
      );
    }
  };

  const handleSplit = () => {
    if (!canSplit) {
      return;
    }
    setIsPlaying(false);
    commitTrimIfNeeded();
    const timelineSplitMs =
      activeClip.timelineStartMs +
      Math.round((playheadSourceMs - trimStartMs) / activeClip.playbackSpeed);
    dispatch(
      splitClipAtPlayhead({
        projectId: project.id,
        clipId: activeClip.id,
        playheadMs: timelineSplitMs,
      }),
    );
  };

  const handleDuplicate = () => {
    setIsPlaying(false);
    commitTrimIfNeeded();
    dispatch(
      duplicateClip({
        projectId: project.id,
        clipId: activeClip.id,
      }),
    );
  };

  const handleDelete = () => {
    setIsPlaying(false);
    const deleteAction = () => {
      const idx = videoClips.findIndex(c => c.id === activeClip.id);
      const nextFallback =
        videoClips[idx + 1]?.id ?? videoClips[idx - 1]?.id ?? null;
      dispatch(deleteClip({ projectId: project.id, clipId: activeClip.id }));
      setSelectedClipId(nextFallback);
    };

    if (videoClips.length <= 1) {
      Alert.alert(
        'Delete Clip',
        'Remove the last clip from this timeline? Original media stays intact.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: deleteAction },
        ],
      );
      return;
    }
    deleteAction();
  };

  const handleDone = () => {
    commitTrimIfNeeded();
    navigation.goBack();
  };

  const stepFrame = (direction: -1 | 1) => {
    setIsPlaying(false);
    setPlayheadSourceMs(prev => {
      const next = prev + direction * frameDurationMs;
      return Math.max(trimStartMs, Math.min(trimEndMs, Math.round(next)));
    });
  };

  const isTrimming = activeDragEdge === 'start' || activeDragEdge === 'end';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          testID="trim-back-button"
          accessibilityRole="button"
          accessibilityLabel="Back to Editor"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [
            styles.iconBtn,
            pressed && styles.iconBtnPressed,
          ]}>
          <AppIcon name="chevronLeft" size={20} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>Trim &amp; Split</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {activeClip.displayName}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="trim-undo-button"
            accessibilityRole="button"
            disabled={!canUndo}
            onPress={() => dispatch(undoTimeline({ projectId: project.id }))}
            style={[styles.smallBtn, !canUndo && styles.disabledBtn]}>
            <AppIcon
              name="undo"
              size={16}
              color={canUndo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="trim-redo-button"
            accessibilityRole="button"
            disabled={!canRedo}
            onPress={() => dispatch(redoTimeline({ projectId: project.id }))}
            style={[styles.smallBtn, !canRedo && styles.disabledBtn]}>
            <AppIcon
              name="redo"
              size={16}
              color={canRedo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="trim-done-button"
            accessibilityRole="button"
            onPress={handleDone}
            style={({ pressed }) => [
              styles.doneBtn,
              pressed && styles.doneBtnPressed,
            ]}>
            <Text style={styles.doneLabel}>Done</Text>
          </Pressable>
        </View>
      </View>

      {/* 1. Large Video Preview with Live Trimming Feedback HUD */}
      <TrimSplitPreview
        clip={activeClip}
        aspectRatio={project.aspectRatio}
        playheadSourceMs={playheadSourceMs}
        selectedDurationMs={selectedDurationMs}
        isPlaying={isPlaying}
        activeDragEdge={activeDragEdge}
      />

      {/* 2. Current & Selected Duration + Playback & Frame-by-Frame Navigation */}
      <TrimTransportBar
        currentSourceMs={currentRelativeMs}
        selectedDurationMs={selectedDurationMs}
        frameRate={project.frameRate}
        isPlaying={isPlaying}
        isTrimming={isTrimming}
        onTogglePlay={() => {
          if (playheadSourceMs >= trimEndMs) {
            setPlayheadSourceMs(trimStartMs);
          }
          setIsPlaying(prev => !prev);
        }}
        onStepPrevFrame={() => stepFrame(-1)}
        onStepNextFrame={() => stepFrame(1)}
        onJumpToStart={() => {
          setIsPlaying(false);
          setPlayheadSourceMs(trimStartMs);
        }}
        onJumpToEnd={() => {
          setIsPlaying(false);
          setPlayheadSourceMs(trimEndMs);
        }}
      />

      {/* 3. Filmstrip Timeline with Draggable Start/End Purple Handles */}
      <PrecisionTrimTimeline
        clip={activeClip}
        allVideoClips={videoClips}
        maxSourceMs={maxSourceMs}
        trimStartMs={trimStartMs}
        trimEndMs={trimEndMs}
        playheadSourceMs={playheadSourceMs}
        activeDragEdge={activeDragEdge}
        onChangeDragEdge={edge => {
          if (edge) {
            setIsPlaying(false);
          }
          setActiveDragEdge(edge);
        }}
        onChangeTrimRange={(nextStart, nextEnd) => {
          setTrimStartMs(nextStart);
          setTrimEndMs(nextEnd);
        }}
        onScrubSourceMs={nextMs => {
          setIsPlaying(false);
          setPlayheadSourceMs(nextMs);
        }}
        onSelectClip={nextClipId => {
          commitTrimIfNeeded();
          setSelectedClipId(nextClipId);
        }}
      />

      {/* 4. Split / Trim / Duplicate / Delete Action Dock */}
      <TrimActionBar
        canSplit={canSplit}
        hasPendingTrim={hasPendingTrim}
        canDelete={videoClips.length > 0}
        onSplit={handleSplit}
        onTrim={handleApplyTrim}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  iconBtnPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  titleBlock: {
    flex: 1,
    paddingHorizontal: 4,
  },
  title: {
    ...typography.subheading,
    fontSize: 16,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.mono,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  disabledBtn: {
    opacity: 0.38,
  },
  doneBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  doneBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  doneLabel: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.heading,
    color: colors.textPrimary,
  },
  emptyBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
});
