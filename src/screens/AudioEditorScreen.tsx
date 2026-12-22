import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon, StudioGradient } from '../components';
import {
  AudioCatalogTrack,
  AudioControlsPanel,
  AudioLibraryBrowser,
  AudioLicenseModal,
  AudioPreviewPortionSheet,
  AudioSortOption,
  AudioSourceMode,
  AudioSourceTabs,
  AudioTimelineDeck,
  cancelVoiceoverRecording,
  cleanupAudioClipResources,
  ExtractAudioPanel,
  getAudioTrackPreviewStatus,
  getCachedCatalogTrackAudioUri,
  getFeaturedTrendingTracks,
  hasNativeCatalogAudioSynth,
  importLocalAudioClipPayload,
  MusicCategory,
  pauseAudioTrackPreview,
  prefetchFeaturedCatalogAudio,
  queryCatalogTracks,
  requestMicrophonePermission,
  resolveAudioSplitPointMs,
  resolvePlayableCatalogTrackUri,
  startAudioTrackPreview,
  startVoiceoverRecording,
  stopAudioTrackPreview,
  stopVoiceoverRecording,
  updateAudioTrackPreviewRange,
  VoiceoverRecorderPanel,
} from '../features/audio';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  addAudioTrackClip,
  attachClipMediaSourceUri,
  deleteClip,
  extractAudioFromVideoClip,
  redoTimeline,
  setAllVideoAudioMuted,
  splitClipAtPlayhead,
  syncAudioClipOffset,
  trimClip,
  undoTimeline,
  updateAudioClipSettings,
  updateClipSpeed,
} from '../store/slices/projectsSlice';
import { useEditorUiStore } from '../store/useEditorUiStore';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { generateId, triggerHapticSelection } from '../utils';

type Props = RootStackScreenProps<'AudioEditor'>;

const SORT_ORDER: readonly AudioSortOption[] = ['popular', 'newest', 'duration'];

export function AudioEditorScreen({ navigation, route }: Props) {
  const { projectId, initialMode } = route.params;
  const dispatch = useAppDispatch();

  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const history = useAppSelector(
    state => state.projects.historyByProjectId[projectId],
  );
  const playheadMs = useEditorUiStore(state => state.playheadMs);

  const [sourceMode, setSourceMode] = useState<AudioSourceMode>(
    initialMode ?? 'music',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<MusicCategory>('All');
  const [sortBy, setSortBy] = useState<AudioSortOption>('popular');
  const [selectedAudioClipId, setSelectedAudioClipId] = useState<string | null>(
    null,
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [voiceoverStatus, setVoiceoverStatus] = useState<string | null>(null);

  // Live audio preview & portion selection state
  const [previewTrack, setPreviewTrack] = useState<AudioCatalogTrack | null>(
    null,
  );
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewPositionMs, setPreviewPositionMs] = useState(0);
  const [portionStartMs, setPortionStartMs] = useState(0);
  const [portionEndMs, setPortionEndMs] = useState(15_000);
  const [licenseTrack, setLicenseTrack] = useState<AudioCatalogTrack | null>(
    null,
  );
  const [toastNotice, setToastNotice] = useState<{
    kind: 'added' | 'removed';
    label: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewRequestIdRef = useRef(0);

  const showToastNotice = useCallback(
    (kind: 'added' | 'removed', label: string) => {
      setToastNotice({ kind, label });
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => {
        setToastNotice(null);
      }, 3600);
    },
    [],
  );

  const videoClips = useMemo(
    () =>
      project?.timeline.tracks.find(track => track.type === 'video')?.clips ??
      [],
    [project],
  );

  const audioClips = useMemo(
    () =>
      project?.timeline.tracks
        .filter(track => track.type === 'audio')
        .flatMap(track => track.clips) ?? [],
    [project],
  );

  const addedTrackTitles = useMemo(
    () => new Set(audioClips.map(clip => clip.displayName)),
    [audioClips],
  );

  const isVideoAudioMuted = useMemo(
    () => videoClips.length > 0 && videoClips.every(clip => clip.isMuted),
    [videoClips],
  );

  const selectedAudioClip = useMemo(() => {
    if (audioClips.length === 0) {
      return null;
    }
    return (
      audioClips.find(clip => clip.id === selectedAudioClipId) ??
      audioClips[audioClips.length - 1] ??
      null
    );
  }, [audioClips, selectedAudioClipId]);

  const featuredTrendingTracks = useMemo(() => getFeaturedTrendingTracks(), []);

  const filteredCatalogTracks = useMemo(
    () =>
      queryCatalogTracks({
        mode: sourceMode === 'sfx' ? 'sfx' : 'music',
        category: selectedCategory,
        searchQuery,
        sortBy,
      }),
    [searchQuery, selectedCategory, sortBy, sourceMode],
  );

  // Poll live preview playback position smoothly while auditioning
  useEffect(() => {
    if (!isPreviewPlaying || !previewTrack) {
      return;
    }
    const timer = setInterval(() => {
      getAudioTrackPreviewStatus()
        .then(status => {
          setPreviewPositionMs(status.positionMs);
        })
        .catch(() => {});
    }, 140);
    return () => clearInterval(timer);
  }, [isPreviewPlaying, previewTrack]);

  useEffect(() => {
    if (!isRecording) {
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setRecordingElapsedMs(Date.now() - started);
    }, 100);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    prefetchFeaturedCatalogAudio();
    return () => {
      previewRequestIdRef.current += 1;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      stopAudioTrackPreview();
      cancelVoiceoverRecording().catch(() => {});
    };
  }, []);

  const handleClosePreview = useCallback(() => {
    previewRequestIdRef.current += 1;
    stopAudioTrackPreview();
    setIsPreviewPlaying(false);
    setIsPreviewLoading(false);
    setPreviewTrack(null);
    setPreviewUri(null);
  }, []);

  const handleSelectSourceMode = useCallback(
    (nextMode: AudioSourceMode) => {
      if (nextMode !== 'music' && nextMode !== 'sfx') {
        handleClosePreview();
      }
      setSourceMode(nextMode);
    },
    [handleClosePreview],
  );

  const startOrTogglePreview = useCallback(
    async (track: AudioCatalogTrack, openPortionOnly = false) => {
      if (previewTrack?.id === track.id && !openPortionOnly) {
        if (isPreviewPlaying) {
          pauseAudioTrackPreview();
          setIsPreviewPlaying(false);
          return;
        }
        if (previewUri) {
          const started = await startAudioTrackPreview({
            uri: previewUri,
            startMs: portionStartMs,
            endMs: portionEndMs,
          });
          setIsPreviewPlaying(started);
          return;
        }
      }

      const requestId = previewRequestIdRef.current + 1;
      previewRequestIdRef.current = requestId;
      stopAudioTrackPreview();

      const defaultStart =
        openPortionOnly && track.hookStartMs > 0 ? track.hookStartMs : 0;
      const defaultEnd =
        openPortionOnly && track.hookStartMs > 0
          ? Math.min(track.durationMs, track.hookStartMs + 15_000)
          : track.durationMs;

      setPreviewTrack(track);
      setPortionStartMs(defaultStart);
      setPortionEndMs(defaultEnd);
      setPreviewPositionMs(defaultStart);
      setIsPreviewLoading(true);
      setIsPreviewPlaying(false);

      const uri = await resolvePlayableCatalogTrackUri(track);
      if (previewRequestIdRef.current !== requestId) {
        return;
      }
      setPreviewUri(uri);
      setIsPreviewLoading(false);

      if (uri) {
        const started = await startAudioTrackPreview({
          uri,
          startMs: defaultStart,
          endMs: defaultEnd,
        });
        if (previewRequestIdRef.current !== requestId) {
          stopAudioTrackPreview();
          return;
        }
        setIsPreviewPlaying(started);
      }
    },
    [isPreviewPlaying, portionEndMs, portionStartMs, previewTrack?.id, previewUri],
  );

  const handleChangePreviewRange = useCallback(
    (nextStartMs: number, nextEndMs: number) => {
      setPortionStartMs(nextStartMs);
      setPortionEndMs(nextEndMs);
      setPreviewPositionMs(nextStartMs);
      updateAudioTrackPreviewRange(nextStartMs, nextEndMs);
    },
    [],
  );

  const handleCycleSort = useCallback(() => {
    setSortBy(prev => {
      const idx = SORT_ORDER.indexOf(prev);
      return SORT_ORDER[(idx + 1) % SORT_ORDER.length] ?? 'popular';
    });
  }, []);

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

  const handleDeleteAudioClip = (clipId: string) => {
    const target = audioClips.find(c => c.id === clipId);
    cleanupAudioClipResources(clipId, target?.mediaSourceUri);
    if (target) {
      showToastNotice('removed', target.displayName);
    }
    dispatch(deleteClip({ projectId: project.id, clipId }));
    if (selectedAudioClipId === clipId) {
      setSelectedAudioClipId(null);
    }
  };

  const handleUseCatalogTrack = (
    track: AudioCatalogTrack,
    customStartMs?: number,
    customEndMs?: number,
  ) => {
    const startMs = customStartMs ?? 0;
    const endMs = customEndMs ?? track.durationMs;
    const spanMs = Math.max(500, endMs - startMs);

    // Stop audition playback so newly added track doesn't clash with catalog preview
    if (isPreviewPlaying) {
      pauseAudioTrackPreview();
      setIsPreviewPlaying(false);
    }

    const immediateUri =
      (previewTrack?.id === track.id ? previewUri : null) ??
      getCachedCatalogTrackAudioUri(track.id);
    const clipId = generateId('aud');

    // Commit immediately so the track appears on the timeline in 0ms with zero stall
    dispatch(
      addAudioTrackClip({
        projectId: project.id,
        clipId,
        title: track.title,
        startMs: playheadMs,
        durationMs: spanMs,
        sourceUri: immediateUri ?? null,
        sourceStartMs: startMs,
        sourceEndMs: endMs,
      }),
    );
    setSelectedAudioClipId(clipId);
    showToastNotice('added', track.title);

    // If native WAV cache isn't warm yet, synthesize in background & attach silently
    if (!immediateUri && hasNativeCatalogAudioSynth()) {
      resolvePlayableCatalogTrackUri(track)
        .then(resolvedUri => {
          if (resolvedUri) {
            dispatch(
              attachClipMediaSourceUri({
                projectId: project.id,
                clipId,
                sourceUri: resolvedUri,
              }),
            );
          }
        })
        .catch(() => {});
    }
  };

  const handleImportLocalAudio = async () => {
    try {
      const payload = await importLocalAudioClipPayload();
      if (!payload) {
        return;
      }
      handleClosePreview();
      dispatch(
        addAudioTrackClip({
          projectId: project.id,
          title: payload.title,
          startMs: playheadMs,
          durationMs: payload.durationMs,
          sourceUri: payload.sourceUri,
        }),
      );
      setSelectedAudioClipId(null);
      showToastNotice('added', payload.title);
    } catch (err) {
      setVoiceoverStatus(
        err instanceof Error ? err.message : 'Could not import audio file.',
      );
    }
  };

  const handleStartVoiceover = async () => {
    setVoiceoverStatus(null);
    const hasMic = await requestMicrophonePermission();
    if (!hasMic) {
      setVoiceoverStatus(
        'Microphone permission is required to record voiceovers.',
      );
      return;
    }
    try {
      stopAudioTrackPreview();
      setIsPreviewPlaying(false);
      await startVoiceoverRecording();
      setRecordingElapsedMs(0);
      setIsRecording(true);
    } catch (err) {
      setVoiceoverStatus(
        err instanceof Error
          ? err.message
          : 'Unable to start voiceover recording.',
      );
    }
  };

  const handleStopVoiceover = async () => {
    setIsRecording(false);
    try {
      const recorded = await stopVoiceoverRecording();
      const durationMs =
        recorded?.durationMs ?? Math.max(1000, recordingElapsedMs);
      const title = recorded?.displayName ?? 'Voiceover Take';
      dispatch(
        addAudioTrackClip({
          projectId: project.id,
          title,
          startMs: playheadMs,
          durationMs,
          sourceUri: recorded?.uri ?? null,
        }),
      );
      setRecordingElapsedMs(0);
      setSelectedAudioClipId(null);
      showToastNotice('added', title);
    } catch (err) {
      setVoiceoverStatus(
        err instanceof Error ? err.message : 'Unable to save voiceover.',
      );
    }
  };

  const handleCancelVoiceover = async () => {
    setIsRecording(false);
    setRecordingElapsedMs(0);
    await cancelVoiceoverRecording();
  };

  const handleSplitSelectedAudio = () => {
    if (!selectedAudioClip) {
      return;
    }
    const splitPoint = resolveAudioSplitPointMs(
      selectedAudioClip.timelineStartMs,
      selectedAudioClip.timelineDurationMs,
      playheadMs,
    );
    if (splitPoint === null) {
      return;
    }
    dispatch(
      splitClipAtPlayhead({
        projectId: project.id,
        clipId: selectedAudioClip.id,
        playheadMs: splitPoint,
      }),
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.header}>
        <Pressable
          testID="audio-back-button"
          accessibilityRole="button"
          accessibilityLabel="Back to Editor"
          onPress={() => {
            stopAudioTrackPreview();
            navigation.goBack();
          }}
          style={({ pressed }) => [
            styles.iconBtn,
            pressed && styles.iconBtnPressed,
          ]}>
          <AppIcon name="chevronLeft" size={20} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>Audio Studio</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {project.name} · Trending &amp; Licensed Audio
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="audio-undo-button"
            disabled={!canUndo}
            onPress={() => {
              triggerHapticSelection();
              dispatch(undoTimeline({ projectId: project.id }));
            }}
            style={[styles.smallBtn, !canUndo && styles.disabledBtn]}>
            <AppIcon
              name="undo"
              size={16}
              color={canUndo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="audio-redo-button"
            disabled={!canRedo}
            onPress={() => {
              triggerHapticSelection();
              dispatch(redoTimeline({ projectId: project.id }));
            }}
            style={[styles.smallBtn, !canRedo && styles.disabledBtn]}>
            <AppIcon
              name="redo"
              size={16}
              color={canRedo ? colors.textPrimary : colors.textMuted}
            />
          </Pressable>
          <Pressable
            testID="audio-done-button"
            onPress={() => {
              triggerHapticSelection();
              stopAudioTrackPreview();
              navigation.goBack();
            }}
            style={styles.doneBtn}>
            <StudioGradient preset="accent" direction="diagonal" />
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
      </View>

      {/* Source Tabs: Music, Sound FX, Extract, Voiceover, Import Local */}
      <AudioSourceTabs
        activeMode={sourceMode}
        onSelectMode={handleSelectSourceMode}
        onImportLocalAudio={handleImportLocalAudio}
      />

      {/* Upper Browser / Recorder / Extractor Stage */}
      <View style={styles.browserStage}>
        {sourceMode === 'music' || sourceMode === 'sfx' ? (
          <>
            <AudioLibraryBrowser
              mode={sourceMode}
              searchQuery={searchQuery}
              selectedCategory={selectedCategory}
              sortBy={sortBy}
              featuredTracks={featuredTrendingTracks}
              tracks={filteredCatalogTracks}
              addedTrackTitles={addedTrackTitles}
              previewTrackId={previewTrack?.id ?? null}
              isPreviewPlaying={isPreviewPlaying}
              onChangeSearch={setSearchQuery}
              onSelectCategory={setSelectedCategory}
              onCycleSort={handleCycleSort}
              onPreviewTrack={track => {
                startOrTogglePreview(track, false).catch(() => {});
              }}
              onSelectPortion={track => {
                startOrTogglePreview(track, true).catch(() => {});
              }}
              onUseTrack={track => handleUseCatalogTrack(track)}
              onShowLicense={setLicenseTrack}
            />

            {previewTrack ? (
              <AudioPreviewPortionSheet
                track={previewTrack}
                trackUri={previewUri}
                isPlaying={isPreviewPlaying}
                isLoading={isPreviewLoading}
                playbackPositionMs={previewPositionMs}
                rangeStartMs={portionStartMs}
                rangeEndMs={portionEndMs}
                videoDurationMs={project.durationMs}
                onTogglePlay={() => {
                  startOrTogglePreview(previewTrack, false).catch(() => {});
                }}
                onChangeRange={handleChangePreviewRange}
                onAddSelection={(startMs, endMs) => {
                  handleUseCatalogTrack(previewTrack, startMs, endMs);
                  handleClosePreview();
                }}
                onOpenLicense={() => setLicenseTrack(previewTrack)}
                onClose={handleClosePreview}
              />
            ) : null}
          </>
        ) : null}

        {sourceMode === 'voiceover' ? (
          <VoiceoverRecorderPanel
            isRecording={isRecording}
            elapsedMs={recordingElapsedMs}
            statusMessage={voiceoverStatus}
            onStartRecord={handleStartVoiceover}
            onStopAndSave={handleStopVoiceover}
            onCancel={handleCancelVoiceover}
          />
        ) : null}

        {sourceMode === 'extract' ? (
          <ExtractAudioPanel
            videoClips={videoClips}
            onExtractClip={videoClipId => {
              const srcClip = videoClips.find(c => c.id === videoClipId);
              dispatch(
                extractAudioFromVideoClip({
                  projectId: project.id,
                  videoClipId,
                }),
              );
              setSelectedAudioClipId(null);
              showToastNotice('added', `${srcClip?.displayName ?? 'Video'} Audio`);
            }}
          />
        ) : null}
      </View>

      {/* Multi-layer Audio Waveform Timeline + Mute Original Video Toggle */}
      <AudioTimelineDeck
        videoClips={videoClips}
        audioClips={audioClips}
        selectedAudioClipId={selectedAudioClip?.id ?? null}
        totalDurationMs={project.durationMs}
        isVideoAudioMuted={isVideoAudioMuted}
        onSelectAudioClip={setSelectedAudioClipId}
        onDeleteAudioClip={handleDeleteAudioClip}
        onToggleVideoAudioMute={() =>
          dispatch(
            setAllVideoAudioMuted({
              projectId: project.id,
              muted: !isVideoAudioMuted,
            }),
          )
        }
      />

      {/* Selected Audio Controls: Volume, Speed, Split, Fade In/Out, Trim, Sync */}
      <View style={styles.controlsStage}>
        <AudioControlsPanel
          clip={selectedAudioClip}
          onChangeVolume={volume => {
            if (selectedAudioClip) {
              dispatch(
                updateAudioClipSettings({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  volume,
                }),
              );
            }
          }}
          onToggleMute={() => {
            if (selectedAudioClip) {
              dispatch(
                updateAudioClipSettings({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  isMuted: !selectedAudioClip.isMuted,
                }),
              );
            }
          }}
          onChangeSpeed={speed => {
            if (selectedAudioClip) {
              dispatch(
                updateClipSpeed({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  speed,
                }),
              );
            }
          }}
          onSplitClip={handleSplitSelectedAudio}
          onChangeFadeIn={fadeInMs => {
            if (selectedAudioClip) {
              dispatch(
                updateAudioClipSettings({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  fadeInMs,
                }),
              );
            }
          }}
          onChangeFadeOut={fadeOutMs => {
            if (selectedAudioClip) {
              dispatch(
                updateAudioClipSettings({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  fadeOutMs,
                }),
              );
            }
          }}
          onTrimStart={deltaMs => {
            if (selectedAudioClip) {
              dispatch(
                trimClip({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  edge: 'start',
                  deltaMs,
                }),
              );
            }
          }}
          onTrimEnd={deltaMs => {
            if (selectedAudioClip) {
              dispatch(
                trimClip({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  edge: 'end',
                  deltaMs,
                }),
              );
            }
          }}
          onNudgeSync={nextStartMs => {
            if (selectedAudioClip) {
              dispatch(
                syncAudioClipOffset({
                  projectId: project.id,
                  clipId: selectedAudioClip.id,
                  timelineStartMs: nextStartMs,
                }),
              );
            }
          }}
          onDeleteClip={() => {
            if (selectedAudioClip) {
              handleDeleteAudioClip(selectedAudioClip.id);
            }
          }}
        />
      </View>

      {toastNotice ? (
        <View
          style={styles.removedToast}
          testID={
            toastNotice.kind === 'removed'
              ? 'audio-studio-removed-toast'
              : 'audio-studio-added-toast'
          }>
          <AppIcon
            name={toastNotice.kind === 'removed' ? 'trash' : 'check'}
            size={13}
            color={
              toastNotice.kind === 'removed' ? colors.danger : colors.success
            }
          />
          <Text numberOfLines={1} style={styles.removedToastText}>
            {toastNotice.kind === 'removed'
              ? `Removed "${toastNotice.label}"`
              : `Added "${toastNotice.label}" to timeline`}
          </Text>
          {toastNotice.kind === 'removed' ? (
            <Pressable
              testID="audio-studio-removed-undo"
              onPress={() => {
                triggerHapticSelection();
                dispatch(undoTimeline({ projectId: project.id }));
                setToastNotice(null);
              }}
              style={styles.removedToastUndoBtn}>
              <Text style={styles.removedToastUndoText}>Undo</Text>
            </Pressable>
          ) : (
            <Pressable
              testID="audio-studio-back-to-editor"
              onPress={() => {
                triggerHapticSelection();
                stopAudioTrackPreview();
                navigation.goBack();
              }}
              style={styles.removedToastUndoBtn}>
              <Text style={styles.removedToastUndoText}>To Editor →</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* Licensing & Attribution Modal */}
      <AudioLicenseModal
        track={licenseTrack}
        onClose={() => setLicenseTrack(null)}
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
    overflow: 'hidden',
    ...shadows.card,
  },
  doneText: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  browserStage: {
    flex: 1,
  },
  controlsStage: {
    maxHeight: 245,
    backgroundColor: colors.cardBackground,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    ...shadows.elevated,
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
  removedToast: {
    marginHorizontal: spacing.pageMargin,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...shadows.elevated,
  },
  removedToastText: {
    flex: 1,
    ...typography.caption,
    fontSize: 12,
    color: colors.textPrimary,
  },
  removedToastUndoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  removedToastUndoText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
});
