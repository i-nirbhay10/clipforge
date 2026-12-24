import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  TextInspectorTab,
  TextLivePreview,
  TextStyleInspector,
  TextTimelineStrip,
} from '../features/text';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  addTextOverlay,
  deleteClip,
  redoTimeline,
  undoTimeline,
  updateClipTransform,
  updateTextOverlayClip,
} from '../store/slices/projectsSlice';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'TextEditor'>;

export function TextEditorScreen({ navigation, route }: Props) {
  const { projectId, initialMode } = route.params;
  const dispatch = useAppDispatch();

  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const history = useAppSelector(
    state => state.projects.historyByProjectId[projectId],
  );
  const playheadMs = useEditorUiStore(state => state.playheadMs);
  const setPlayheadMs = useEditorUiStore(state => state.setPlayheadMs);

  const [activeTab, setActiveTab] = useState<TextInspectorTab>(
    initialMode === 'captions' ? 'subtitles' : 'content',
  );
  const [selectedTextClipId, setSelectedTextClipId] = useState<string | null>(
    null,
  );
  const [animationTriggerKey, setAnimationTriggerKey] = useState(0);

  const videoClips = useMemo(
    () =>
      project?.timeline.tracks.find(track => track.type === 'video')?.clips ??
      [],
    [project],
  );

  const textClips = useMemo(
    () =>
      project?.timeline.tracks.find(track => track.type === 'text')?.clips ??
      [],
    [project],
  );

  const selectedTextClip = useMemo(() => {
    if (textClips.length === 0) {
      return null;
    }
    return (
      textClips.find(clip => clip.id === selectedTextClipId) ??
      textClips[textClips.length - 1] ??
      null
    );
  }, [selectedTextClipId, textClips]);

  const activeVideoClip = useMemo(() => {
    if (videoClips.length === 0) {
      return null;
    }
    return (
      videoClips.find(
        clip =>
          playheadMs >= clip.timelineStartMs &&
          playheadMs < clip.timelineStartMs + clip.timelineDurationMs,
      ) ??
      videoClips[0] ??
      null
    );
  }, [playheadMs, videoClips]);

  const visibleTextClips = useMemo(() => {
    const atPlayhead = textClips.filter(
      clip =>
        playheadMs >= clip.timelineStartMs &&
        playheadMs <= clip.timelineStartMs + clip.timelineDurationMs,
    );
    if (
      selectedTextClip &&
      !atPlayhead.some(item => item.id === selectedTextClip.id)
    ) {
      return [...atPlayhead, selectedTextClip];
    }
    return atPlayhead;
  }, [playheadMs, selectedTextClip, textClips]);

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

  const handleAddText = () => {
    dispatch(
      addTextOverlay({
        projectId: project.id,
        content: 'Tap to edit text',
        startMs: playheadMs,
        durationMs: 3000,
        color: '#FFFFFF',
        isCaption: false,
      }),
    );
    setSelectedTextClipId(null);
    setActiveTab('content');
  };

  const handleGenerateAutoCaptions = () => {
    const spanMs = Math.max(6000, project.durationMs);
    const cueLengthMs = 2500;
    const cueCount = Math.min(4, Math.max(2, Math.floor(spanMs / cueLengthMs)));

    for (let i = 0; i < cueCount; i += 1) {
      dispatch(
        addTextOverlay({
          projectId: project.id,
          content: `Caption line ${i + 1}`,
          startMs: i * cueLengthMs,
          durationMs: cueLengthMs - 150,
          color: '#FFFFFF',
          isCaption: true,
        }),
      );
    }
    setSelectedTextClipId(null);
    setActiveTab('subtitles');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.header}>
        <Pressable
          testID="text-back-button"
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
          <Text style={styles.title}>Text &amp; Subtitles</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {project.name}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="text-undo-button"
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
            testID="text-redo-button"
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
            testID="text-done-button"
            onPress={() => navigation.goBack()}
            style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
      </View>

      {/* 1. Live Video Preview with Draggable, Animated Text Overlay */}
      <TextLivePreview
        aspectRatio={project.aspectRatio}
        activeVideoClip={activeVideoClip}
        visibleTextClips={visibleTextClips}
        selectedTextClipId={selectedTextClip?.id ?? null}
        playheadMs={playheadMs}
        animationTriggerKey={animationTriggerKey}
        onSelectTextClip={setSelectedTextClipId}
        onDragSelectedPosition={(x, y) => {
          if (selectedTextClip) {
            dispatch(
              updateTextOverlayClip({
                projectId: project.id,
                clipId: selectedTextClip.id,
                position: { x, y },
              }),
            );
          }
        }}
        onTransformTextClip={(clipId, patch) => {
          dispatch(
            updateClipTransform({
              projectId: project.id,
              clipId,
              position: patch.position,
              scale: patch.scale,
              scaleX: patch.scaleX,
              scaleY: patch.scaleY,
              rotationDeg: patch.rotationDeg,
              boxWidthNorm: patch.boxWidthNorm,
            }),
          );
        }}
      />

      {/* 2. Quick Action Strip: Add Text, Auto Captions, Subtitle Editor, Delete */}
      <View style={styles.actionStrip}>
        <Pressable
          testID="text-add-button"
          accessibilityRole="button"
          onPress={handleAddText}
          style={styles.primaryPill}>
          <AppIcon name="plus" size={14} color="#FFFFFF" />
          <Text style={styles.primaryPillText}>Add Text</Text>
        </Pressable>

        <Pressable
          testID="text-auto-captions-button"
          accessibilityRole="button"
          onPress={() => setActiveTab('subtitles')}
          style={styles.secondaryPill}>
          <AppIcon name="captions" size={14} color={colors.accent} />
          <Text style={styles.secondaryPillText}>Auto Captions</Text>
        </Pressable>

        {selectedTextClip ? (
          <Pressable
            testID="text-delete-button"
            accessibilityRole="button"
            accessibilityLabel="Delete selected text"
            onPress={() => {
              dispatch(
                deleteClip({
                  projectId: project.id,
                  clipId: selectedTextClip.id,
                }),
              );
              setSelectedTextClipId(null);
            }}
            style={styles.deleteBtn}>
            <AppIcon name="trash" size={15} color={colors.danger} />
          </Pressable>
        ) : null}
      </View>

      {/* 3. Tabbed Style / Font / Animation / Layout / Subtitle Inspector */}
      <TextStyleInspector
        activeTab={activeTab}
        selectedClip={selectedTextClip}
        allTextClips={textClips}
        onSelectTab={setActiveTab}
        onUpdateStyle={patch => {
          if (selectedTextClip) {
            dispatch(
              updateTextOverlayClip({
                projectId: project.id,
                clipId: selectedTextClip.id,
                textStyle: patch,
              }),
            );
          }
        }}
        onUpdatePosition={(x, y) => {
          if (selectedTextClip) {
            dispatch(
              updateTextOverlayClip({
                projectId: project.id,
                clipId: selectedTextClip.id,
                position: { x, y },
              }),
            );
          }
        }}
        onUpdateRotation={rotationDeg => {
          if (selectedTextClip) {
            dispatch(
              updateTextOverlayClip({
                projectId: project.id,
                clipId: selectedTextClip.id,
                rotationDeg,
              }),
            );
          }
        }}
        onSelectSubtitleClip={clipId => {
          setSelectedTextClipId(clipId);
          const found = textClips.find(c => c.id === clipId);
          if (found) {
            setPlayheadMs(found.timelineStartMs);
          }
        }}
        onEditSubtitleText={(clipId, content) => {
          dispatch(
            updateTextOverlayClip({
              projectId: project.id,
              clipId,
              textStyle: { content },
            }),
          );
        }}
        onTriggerAutoCaptions={handleGenerateAutoCaptions}
        onReplayAnimation={() => setAnimationTriggerKey(k => k + 1)}
      />

      {/* 4. Bottom Text Timeline */}
      <TextTimelineStrip
        videoClips={videoClips}
        textClips={textClips}
        selectedTextClip={selectedTextClip}
        totalDurationMs={project.durationMs}
        onSelectTextClip={clip => {
          setSelectedTextClipId(clip.id);
          setPlayheadMs(clip.timelineStartMs);
        }}
        onAdjustTiming={(nextStartMs, nextDurationMs) => {
          if (selectedTextClip) {
            dispatch(
              updateTextOverlayClip({
                projectId: project.id,
                clipId: selectedTextClip.id,
                timelineStartMs: nextStartMs,
                timelineDurationMs: nextDurationMs,
              }),
            );
          }
        }}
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
  actionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: spacing.xs,
    gap: 8,
    backgroundColor: colors.background,
  },
  primaryPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...shadows.card,
  },
  primaryPillText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  secondaryPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...shadows.card,
  },
  secondaryPillText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  deleteBtn: {
    marginLeft: 'auto',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.heading,
    color: colors.textPrimary,
  },
});
