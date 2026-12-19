import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  AdjacentClipsTimeline,
  TRANSITION_PRESETS,
  TransitionCategory,
  TransitionDurationBar,
  TransitionLibraryCarousel,
  TransitionPreviewStage,
} from '../features/transitions';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  duplicateClip,
  redoTimeline,
  setClipTransition,
  undoTimeline,
} from '../store/slices/projectsSlice';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'Transitions'>;

export function TransitionsScreen({ navigation, route }: Props) {
  const { projectId, targetClipId: initialTargetClipId } = route.params;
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

  const [selectedTargetClipId, setSelectedTargetClipId] = useState<string>(
    initialTargetClipId ?? videoClips[1]?.id ?? '',
  );
  const [selectedCategory, setSelectedCategory] =
    useState<TransitionCategory>('All');
  const [applyToAll, setApplyToAll] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [draftDurationMs, setDraftDurationMs] = useState<number | null>(null);

  const effectiveTargetIndex = useMemo(() => {
    if (videoClips.length < 2) {
      return -1;
    }
    const idx = videoClips.findIndex(c => c.id === selectedTargetClipId);
    return idx >= 1 ? idx : 1;
  }, [selectedTargetClipId, videoClips]);

  const outgoingClip =
    effectiveTargetIndex >= 1 ? videoClips[effectiveTargetIndex - 1] : null;
  const incomingClip =
    effectiveTargetIndex >= 1 ? videoClips[effectiveTargetIndex] : null;

  const activeTransitionId = incomingClip?.transitionIn?.type ?? 'none';
  const committedDurationMs = incomingClip?.transitionIn?.durationMs ?? 700;
  const activeDurationMs = draftDurationMs ?? committedDurationMs;

  const activeTransitionObj = useMemo(
    () =>
      TRANSITION_PRESETS.find(item => item.id === activeTransitionId) ??
      TRANSITION_PRESETS[0]!,
    [activeTransitionId],
  );

  const filteredTransitions = useMemo(() => {
    if (selectedCategory === 'All') {
      return TRANSITION_PRESETS;
    }
    return TRANSITION_PRESETS.filter(
      item => item.id === 'none' || item.category === selectedCategory,
    );
  }, [selectedCategory]);

  if (!project) {
    return (
      <SafeAreaView style={styles.emptyWrap} edges={['top', 'bottom']}>
        <Text style={styles.emptyTitle}>Project not found</Text>
        <AppButton label="Back" onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;

  const commitTransition = (
    transitionType: string,
    durationMs: number,
    allFlag: boolean = applyToAll,
  ) => {
    if (!incomingClip) {
      return;
    }
    dispatch(
      setClipTransition({
        projectId: project.id,
        clipId: incomingClip.id,
        transitionType,
        durationMs,
        applyToAll: allFlag,
      }),
    );
    setPreviewKey(k => k + 1);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          testID="transitions-back-button"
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
          <Text style={styles.title}>Transitions</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {project.name}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="transitions-undo-button"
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
            testID="transitions-redo-button"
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
            testID="transitions-done-button"
            onPress={() => navigation.goBack()}
            style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
      </View>

      {videoClips.length < 2 || !outgoingClip || !incomingClip ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Add Two Adjacent Clips</Text>
          <Text style={styles.emptyBody}>
            Transitions blend the cut between two adjacent video clips. Add
            another clip or duplicate your current clip to preview transitions.
          </Text>
          {videoClips[0] ? (
            <AppButton
              testID="duplicate-for-transition-button"
              label="Duplicate Current Clip"
              icon="copy"
              onPress={() =>
                dispatch(
                  duplicateClip({
                    projectId: project.id,
                    clipId: videoClips[0]!.id,
                  }),
                )
              }
            />
          ) : null}
          <AppButton
            label="Import Another Clip"
            variant="secondary"
            onPress={() =>
              navigation.navigate('MediaPicker', {
                projectId: project.id,
                mode: 'addMedia',
              })
            }
          />
        </View>
      ) : (
        <>
          {/* 1. Live Animated Transition Preview + Preview Transition Button */}
          <TransitionPreviewStage
            outgoingClip={outgoingClip}
            incomingClip={incomingClip}
            aspectRatio={project.aspectRatio}
            transition={activeTransitionObj}
            durationMs={activeDurationMs}
            previewKey={previewKey}
            onReplayPreview={() => setPreviewKey(k => k + 1)}
          />

          {/* 2. Adjacent Video Clips Timeline with Transition Indicator */}
          <AdjacentClipsTimeline
            videoClips={videoClips}
            selectedTargetClipId={incomingClip.id}
            onSelectTransitionSeam={clipId => {
              setSelectedTargetClipId(clipId);
              setDraftDurationMs(null);
              setPreviewKey(k => k + 1);
            }}
          />

          {/* 3. Transition Duration Slider + Apply to All Option */}
          <TransitionDurationBar
            durationMs={activeDurationMs}
            disabled={activeTransitionId === 'none'}
            applyToAll={applyToAll}
            cutCount={videoClips.length - 1}
            onChangeDurationMs={nextMs => setDraftDurationMs(nextMs)}
            onChangeDurationEndMs={finalMs => {
              setDraftDurationMs(null);
              commitTransition(activeTransitionId, finalMs);
            }}
            onToggleApplyToAll={() => {
              const nextFlag = !applyToAll;
              setApplyToAll(nextFlag);
              if (nextFlag) {
                commitTransition(activeTransitionId, activeDurationMs, true);
              }
            }}
          />

          {/* 4. Categorized Transition Library with Preview Thumbnails */}
          <TransitionLibraryCarousel
            selectedCategory={selectedCategory}
            transitions={filteredTransitions}
            selectedTransitionId={activeTransitionId}
            onSelectCategory={setSelectedCategory}
            onSelectTransition={item =>
              commitTransition(
                item.id,
                item.id === 'none' ? activeDurationMs : item.defaultDurationMs,
              )
            }
          />
        </>
      )}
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
    ...typography.caption,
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
  doneText: {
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
    maxWidth: 300,
  },
});
