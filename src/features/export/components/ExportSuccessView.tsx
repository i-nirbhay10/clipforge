import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { AppButton, AppIcon, GradientButton } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { ExportFormat, ExportFrameRate, ExportResolution } from '../types';
import { formatFileSize } from '../utils/exportEstimator';

interface ExportSuccessViewProps {
  projectName: string;
  thumbnailUri: string | null;
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  format: ExportFormat;
  fileSizeBytes: number;
  isSavedToDevice: boolean;
  isSaving: boolean;
  onSaveToDevice: () => void;
  onShareVideo: () => void;
  onBackToHome: () => void;
}

export function ExportSuccessView({
  projectName,
  thumbnailUri,
  resolution,
  frameRate,
  format,
  fileSizeBytes,
  isSavedToDevice,
  isSaving,
  onSaveToDevice,
  onShareVideo,
  onBackToHome,
}: ExportSuccessViewProps) {
  return (
    <View style={styles.container} testID="export-success-state">
      <View style={styles.heroBlock}>
        <View style={styles.successHalo}>
          <View style={styles.successCircle}>
            <AppIcon name="check" size={26} color={colors.textOnAccent} />
          </View>
        </View>

        <Text style={styles.title}>Export Complete</Text>
        <Text style={styles.subtitle}>
          {projectName} is ready to save and share.
        </Text>

        {/* Exported Video Thumbnail Showcase */}
        <View style={styles.thumbCard} testID="export-success-thumbnail">
          {thumbnailUri ? (
            <Image
              source={{ uri: thumbnailUri }}
              style={styles.thumbImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.thumbFallback}>
              <AppIcon name="film" size={34} color={colors.accent} />
            </View>
          )}
          <View style={styles.metaBar}>
            <Text style={styles.metaText}>
              {resolution} · {frameRate} FPS · {format}
            </Text>
            <Text style={styles.sizeText}>
              {fileSizeBytes > 0
                ? formatFileSize(fileSizeBytes, true)
                : 'Ready'}
            </Text>
          </View>
        </View>

        {isSavedToDevice ? (
          <View style={styles.savedBanner} testID="export-saved-badge">
            <AppIcon name="check" size={14} color={colors.success} />
            <Text style={styles.savedBannerText}>
              Saved to Movies / Clipforge
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actionsStack}>
        <GradientButton
          testID="export-save-device-button"
          label={
            isSavedToDevice
              ? 'Saved to Device'
              : isSaving
                ? 'Saving to Gallery...'
                : 'Save to Device'
          }
          onPress={onSaveToDevice}
        />

        <View style={styles.secondaryRow}>
          <AppButton
            testID="export-share-button"
            label="Share Video"
            icon="export"
            variant="secondary"
            onPress={onShareVideo}
            style={styles.halfBtn}
          />
          <AppButton
            testID="export-back-home-button"
            label="Back to Home"
            icon="home"
            variant="secondary"
            onPress={onBackToHome}
            style={styles.halfBtn}
          />
        </View>
      </View>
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
  heroBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successHalo: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  successCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.display,
    fontSize: 24,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  thumbCard: {
    width: '100%',
    height: 196,
    borderRadius: radii.lg,
    backgroundColor: colors.cardBackground,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.elevated,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
  },
  metaBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(25, 28, 27, 0.86)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  metaText: {
    ...typography.mono,
    fontSize: 11,
    color: '#FFFFFF',
  },
  sizeText: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: '#A3FAEF',
  },
  savedBanner: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  savedBannerText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600',
  },
  actionsStack: {
    gap: spacing.sm,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
});
