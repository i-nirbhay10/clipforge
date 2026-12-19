import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AppButton } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { ExportFormat, ExportFrameRate, ExportResolution } from '../types';
import { formatRemainingEta } from '../utils/exportEstimator';

interface ExportRenderingViewProps {
  projectName: string;
  thumbnailUri: string | null;
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  format: ExportFormat;
  progress: number;
  estimatedRemainingMs: number;
  onCancel: () => void;
}

const RING_SIZE = 204;

export function ExportRenderingView({
  projectName,
  thumbnailUri,
  resolution,
  frameRate,
  format,
  progress,
  estimatedRemainingMs,
  onCancel,
}: ExportRenderingViewProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const percent = Math.round(clamped * 100);
  const pulse = useSharedValue(1);
  const spin = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.97, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
    spin.value = withRepeat(
      withTiming(360, { duration: 2200, easing: Easing.linear }),
      -1,
      false,
    );
  }, [pulse, spin]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  return (
    <View style={styles.container} testID="export-rendering-state">
      <View style={styles.centerBlock}>
        <Animated.View style={[styles.ringContainer, pulseStyle]}>
          <View pointerEvents="none" style={styles.ambientGlow} />
          <View pointerEvents="none" style={styles.trackRing} />
          <Animated.View
            pointerEvents="none"
            style={[styles.progressSpinnerRing, spinnerStyle]}
          />

          <View style={styles.ringCenter}>
            {thumbnailUri ? (
              <Image
                source={{ uri: thumbnailUri }}
                style={[StyleSheet.absoluteFill, styles.centerThumb]}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.percentOverlay}>
              <Text testID="export-progress-percent" style={styles.percentText}>
                {percent}%
              </Text>
              <Text style={styles.renderingTag}>RENDERING</Text>
            </View>
          </View>
        </Animated.View>

        <View style={styles.linearBarTrack}>
          <View
            style={[
              styles.linearBarFill,
              { width: `${Math.max(4, percent)}%` },
            ]}
          />
        </View>

        <Text style={styles.heading}>Exporting {projectName}</Text>
        <Text testID="export-remaining-eta" style={styles.etaText}>
          {formatRemainingEta(estimatedRemainingMs)}
        </Text>

        <View style={styles.specBadge}>
          <Text style={styles.specBadgeText}>
            {resolution} · {frameRate} FPS · {format} · Hardware MediaCodec
          </Text>
        </View>

        <Text style={styles.keepOpenNote}>
          Keep Clipforge open while your video renders locally on this device.
        </Text>
      </View>

      <AppButton
        testID="cancel-export-button"
        label="Cancel Export"
        variant="danger"
        onPress={onCancel}
        style={styles.cancelBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    position: 'relative',
  },
  ambientGlow: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    backgroundColor: colors.accentSoft,
  },
  trackRing: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 10,
    borderColor: colors.surfaceContainer,
  },
  progressSpinnerRing: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 10,
    borderTopColor: colors.primary,
    borderRightColor: colors.ochre,
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  ringCenter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    overflow: 'hidden',
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.elevated,
  },
  centerThumb: {
    opacity: 0.2,
  },
  percentOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    ...typography.mono,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  renderingTag: {
    ...typography.overline,
    fontSize: 9,
    letterSpacing: 1.6,
    color: colors.primary,
    marginTop: 2,
  },
  linearBarTrack: {
    width: '72%',
    maxWidth: 240,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  linearBarFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  heading: {
    ...typography.heading,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  etaText: {
    ...typography.mono,
    fontSize: 13,
    color: colors.primary,
    marginTop: 6,
  },
  specBadge: {
    marginTop: spacing.md,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    ...shadows.card,
  },
  specBadgeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  keepOpenNote: {
    ...typography.caption,
    color: colors.cliporaTextMuted,
    textAlign: 'center',
    marginTop: spacing.md,
    maxWidth: 270,
  },
  cancelBtn: {
    width: '100%',
  },
});
