import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon } from '../components';
import {
  cancelNativeExport,
  DeviceExportCapabilities,
  estimateFileSizeMb,
  ExportCompletedResult,
  ExportFormat,
  ExportFrameRate,
  ExportQualityPreset,
  ExportRenderingView,
  ExportResolution,
  ExportScreenPhase,
  ExportSettingsView,
  ExportSuccessView,
  getDeviceExportCapabilities,
  resolveBitrateMbps,
  runNativeProjectExport,
  saveExportToDevice,
  shareExportedVideo,
  subscribeExportEvents,
} from '../features/export';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import { markProjectExported } from '../store/slices/projectsSlice';
import { recordExportHistory } from '../store/slices/settingsSlice';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'Export'>;

export function ExportScreen({ navigation, route }: Props) {
  const { projectId } = route.params;
  const dispatch = useAppDispatch();
  const project = useAppSelector(state =>
    state.projects.items.find(item => item.id === projectId),
  );
  const defaultResolution = useAppSelector(
    state => state.settings?.preferences.defaultExportResolution ?? '1080p',
  );
  const defaultFrameRate = useAppSelector(
    state => state.settings?.preferences.defaultFrameRate ?? 30,
  );

  const [phase, setPhase] = useState<ExportScreenPhase>('configure');
  const [capabilities, setCapabilities] = useState<DeviceExportCapabilities>({
    maxWidth: 1920,
    maxHeight: 1080,
    supports2K: true,
    supports4K: true,
    supports60Fps: true,
  });
  const [resolution, setResolution] =
    useState<ExportResolution>(defaultResolution);
  const [frameRate, setFrameRate] = useState<ExportFrameRate>(
    project?.frameRate === 60 ? 60 : defaultFrameRate,
  );
  const [quality, setQuality] = useState<ExportQualityPreset>('recommended');
  const [format, setFormat] = useState<ExportFormat>('MP4');
  const [customBitrateMbps, setCustomBitrateMbps] = useState<number>(14);
  const [smartHdr, setSmartHdr] = useState<boolean>(true);
  const [quickShareNote, setQuickShareNote] = useState<string | null>(null);

  const [progress, setProgress] = useState(0);
  const [remainingMs, setRemainingMs] = useState(0);
  const [exportResult, setExportResult] =
    useState<ExportCompletedResult | null>(null);
  const [savedGalleryUri, setSavedGalleryUri] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const activeRunIdRef = useRef(0);
  const finalizedRunIdRef = useRef(-1);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeRunIdRef.current += 1;
    };
  }, []);

  const finalizeExportSuccess = useCallback(
    (runId: number, result: ExportCompletedResult) => {
      if (
        !isMountedRef.current ||
        runId !== activeRunIdRef.current ||
        finalizedRunIdRef.current === runId
      ) {
        return;
      }
      finalizedRunIdRef.current = runId;
      setProgress(1);
      setRemainingMs(0);
      setExportResult(result);
      dispatch(markProjectExported({ projectId }));
      dispatch(
        recordExportHistory({
          projectName: project?.name ?? 'Untitled Project',
          resolution,
          frameRate,
          fileSizeBytes: result.fileSizeBytes,
        }),
      );
      setPhase('success');
    },
    [dispatch, frameRate, project?.name, projectId, resolution],
  );

  useEffect(() => {
    let active = true;
    getDeviceExportCapabilities()
      .then(caps => {
        if (active) {
          setCapabilities(caps);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeExportEvents({
      onProgress: event => {
        if (!isMountedRef.current) {
          return;
        }
        setProgress(event.progress);
        setRemainingMs(event.estimatedRemainingMs);
      },
      onCompleted: result => {
        finalizeExportSuccess(activeRunIdRef.current, result);
      },
      onFailed: err => {
        if (!isMountedRef.current) {
          return;
        }
        setErrorMessage(err.message);
        setPhase('error');
      },
    });
    return unsubscribe;
  }, [finalizeExportSuccess]);

  const resolvedBitrateMbps = useMemo(
    () =>
      resolveBitrateMbps({
        resolution,
        frameRate,
        quality,
        customBitrateMbps,
      }),
    [customBitrateMbps, frameRate, quality, resolution],
  );

  const estimatedSizeMb = useMemo(() => {
    const baseMb = estimateFileSizeMb(
      project?.durationMs ?? 0,
      resolvedBitrateMbps,
    );
    if (format === 'M4A') {
      return Number(
        Math.max(0.1, ((project?.durationMs ?? 0) / 1000) * 0.024).toFixed(1),
      );
    }
    if (format === 'HEVC') {
      return Number((baseMb * 0.68).toFixed(1));
    }
    return baseMb;
  }, [format, project?.durationMs, resolvedBitrateMbps]);

  if (!project) {
    return (
      <SafeAreaView style={styles.notFoundWrap} edges={['top', 'bottom']}>
        <Text style={styles.notFoundTitle}>Project not found</Text>
        <AppButton label="Back to Home" onPress={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const handleStartExport = async () => {
    const runId = activeRunIdRef.current + 1;
    activeRunIdRef.current = runId;
    setErrorMessage(null);
    setQuickShareNote(null);
    setProgress(0);
    setRemainingMs(Math.max(3000, Math.round(project.durationMs * 0.6)));
    setSavedGalleryUri(null);
    setPhase('rendering');

    try {
      const result = await runNativeProjectExport({
        project,
        resolution,
        frameRate,
        bitrateMbps: resolvedBitrateMbps,
        codec: format === 'HEVC' ? 'hevc' : 'h264',
        audioOnly: format === 'M4A',
      });
      finalizeExportSuccess(runId, result);
    } catch (err) {
      if (!isMountedRef.current || runId !== activeRunIdRef.current) {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to export video.';
      if (message.toLowerCase().includes('cancelled')) {
        setPhase('configure');
        return;
      }
      setErrorMessage(message);
      setPhase('error');
    }
  };

  const handleCancelExport = async () => {
    activeRunIdRef.current += 1;
    await cancelNativeExport();
    if (!isMountedRef.current) {
      return;
    }
    setProgress(0);
    setPhase('configure');
  };

  const handleSaveToDevice = async () => {
    if (!exportResult || savedGalleryUri || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const uri = await saveExportToDevice(
        exportResult.outputPath,
        project.name,
      );
      setSavedGalleryUri(uri);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save to device gallery.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareVideo = async () => {
    if (!exportResult) {
      return;
    }
    let shareUri = savedGalleryUri ?? exportResult.outputUri;
    if (!savedGalleryUri) {
      try {
        shareUri = await saveExportToDevice(
          exportResult.outputPath,
          project.name,
        );
        setSavedGalleryUri(shareUri);
      } catch {
        // Fallback to direct output URI if gallery save was skipped
      }
    }
    await shareExportedVideo(shareUri, project.name);
  };

  const handleQuickSharePreset = (target: 'reels' | 'tiktok' | 'shorts' | 'copy') => {
    if (target === 'reels' || target === 'tiktok' || target === 'shorts') {
      setResolution('1080p');
      setFrameRate(target === 'shorts' && capabilities.supports60Fps ? 60 : 30);
      setQuality('recommended');
      const label =
        target === 'reels'
          ? 'Reels'
          : target === 'tiktok'
            ? 'TikTok'
            : 'Shorts';
      setQuickShareNote(`Optimized for ${label} (1080p · H.264)`);
    } else {
      setQuickShareNote('Project export preset copied to clip metadata');
    }
  };

  const handleBackToHome = () => {
    navigation.popToTop();
  };

  const headerTitle =
    phase === 'rendering'
      ? 'Rendering video'
      : phase === 'success'
        ? 'Export ready'
        : 'Export video';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Stitch Top Contextual Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            testID="export-back-button"
            accessibilityRole="button"
            accessibilityLabel="Back to timeline editor"
            disabled={phase === 'rendering'}
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.iconButton,
              phase === 'rendering' && styles.disabledBtn,
              pressed && styles.iconButtonPressed,
            ]}>
            <AppIcon name="chevronLeft" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.headerTitles}>
            <Text numberOfLines={1} style={styles.headerTitle}>
              {headerTitle}
            </Text>
            <Text numberOfLines={1} style={styles.headerSubtitle}>
              {project.name}
            </Text>
          </View>
        </View>

        <View style={styles.aspectPill}>
          <Text style={styles.aspectPillText}>{project.aspectRatio}</Text>
        </View>
      </View>

      {phase === 'configure' ? (
        <ExportSettingsView
          project={project}
          capabilities={capabilities}
          resolution={resolution}
          frameRate={frameRate}
          format={format}
          quality={quality}
          customBitrateMbps={customBitrateMbps}
          resolvedBitrateMbps={resolvedBitrateMbps}
          estimatedSizeMb={estimatedSizeMb}
          smartHdr={smartHdr}
          quickShareNote={quickShareNote}
          onSelectResolution={setResolution}
          onSelectFrameRate={setFrameRate}
          onSelectFormat={setFormat}
          onSelectQuality={setQuality}
          onChangeCustomBitrate={setCustomBitrateMbps}
          onToggleSmartHdr={() => setSmartHdr(prev => !prev)}
          onQuickSharePreset={handleQuickSharePreset}
          onStartExport={handleStartExport}
        />
      ) : null}

      {phase === 'rendering' ? (
        <ExportRenderingView
          projectName={project.name}
          thumbnailUri={project.thumbnailUri}
          resolution={resolution}
          frameRate={frameRate}
          format={format}
          progress={progress}
          estimatedRemainingMs={remainingMs}
          onCancel={handleCancelExport}
        />
      ) : null}

      {phase === 'success' ? (
        <ExportSuccessView
          projectName={project.name}
          thumbnailUri={project.thumbnailUri}
          resolution={resolution}
          frameRate={frameRate}
          format={format}
          fileSizeBytes={exportResult?.fileSizeBytes ?? 0}
          isSavedToDevice={Boolean(savedGalleryUri)}
          isSaving={isSaving}
          onSaveToDevice={handleSaveToDevice}
          onShareVideo={handleShareVideo}
          onBackToHome={handleBackToHome}
        />
      ) : null}

      {phase === 'error' ? (
        <View style={styles.errorWrap} testID="export-error-state">
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Export Interrupted</Text>
            <Text style={styles.errorBody}>
              {errorMessage ?? 'An unexpected error occurred during rendering.'}
            </Text>
            <View style={styles.errorActions}>
              <AppButton
                label="Adjust Settings"
                variant="secondary"
                onPress={() => setPhase('configure')}
                style={styles.flexBtn}
              />
              <AppButton
                label="Retry Export"
                onPress={handleStartExport}
                style={styles.flexBtn}
              />
            </View>
          </View>
        </View>
      ) : null}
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  iconButtonPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  disabledBtn: {
    opacity: 0.35,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    ...typography.subheading,
    fontSize: 16,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  aspectPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  aspectPillText: {
    ...typography.mono,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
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
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    padding: spacing.xl,
    ...shadows.elevated,
  },
  errorTitle: {
    ...typography.heading,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  errorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
