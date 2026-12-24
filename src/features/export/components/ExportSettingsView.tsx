import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { STITCH_IMAGES } from '../../../assets/stitch';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { AspectRatioPreset, Project } from '../../../types';
import {
  formatDuration,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';
import {
  DeviceExportCapabilities,
  EXPORT_FORMATS,
  EXPORT_FRAME_RATES,
  EXPORT_QUALITIES,
  EXPORT_RESOLUTIONS,
  ExportFormat,
  ExportFrameRate,
  ExportQualityPreset,
  ExportResolution,
} from '../types';
import { formatFileSize } from '../utils/exportEstimator';

interface ExportSettingsViewProps {
  project: Project;
  capabilities: DeviceExportCapabilities;
  resolution: ExportResolution;
  frameRate: ExportFrameRate;
  format: ExportFormat;
  quality: ExportQualityPreset;
  customBitrateMbps: number;
  resolvedBitrateMbps: number;
  estimatedSizeMb: number;
  smartHdr?: boolean;
  quickShareNote?: string | null;
  onSelectResolution: (res: ExportResolution) => void;
  onSelectFrameRate: (fps: ExportFrameRate) => void;
  onSelectFormat?: (format: ExportFormat) => void;
  onSelectQuality: (quality: ExportQualityPreset) => void;
  onChangeCustomBitrate: (mbps: number) => void;
  onToggleSmartHdr?: () => void;
  onQuickSharePreset?: (target: 'reels' | 'tiktok' | 'shorts' | 'copy') => void;
  onStartExport: () => void;
}

const CUSTOM_BITRATE_PRESETS = [4, 8, 14, 24, 36, 50];

const QUICK_SHARE_TARGETS: ReadonlyArray<{
  id: 'reels' | 'tiktok' | 'shorts' | 'copy';
  label: string;
  icon: AppIconName;
  neutral?: boolean;
}> = [
  { id: 'reels', label: 'Reels', icon: 'film' },
  { id: 'tiktok', label: 'TikTok', icon: 'audio' },
  { id: 'shorts', label: 'Shorts', icon: 'play' },
  { id: 'copy', label: 'Copy link', icon: 'link', neutral: true },
];

function formatDimensions(
  resolution: ExportResolution,
  aspectRatio: AspectRatioPreset,
): string {
  const shortSideMap: Record<ExportResolution, number> = {
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '2K': 1440,
    '4K': 2160,
  };
  const shortSide = shortSideMap[resolution];
  if (aspectRatio === '1:1') {
    return `${shortSide} × ${shortSide}`;
  }
  if (aspectRatio === '16:9') {
    const width = Math.round((shortSide * 16) / 9);
    return `${width} × ${shortSide}`;
  }
  if (aspectRatio === '4:5') {
    const height = Math.round((shortSide * 5) / 4);
    return `${shortSide} × ${height}`;
  }
  const height = Math.round((shortSide * 16) / 9);
  return `${shortSide} × ${height}`;
}

export function ExportSettingsView({
  project,
  capabilities,
  resolution,
  frameRate,
  format,
  quality,
  customBitrateMbps,
  resolvedBitrateMbps,
  estimatedSizeMb,
  smartHdr = true,
  quickShareNote = null,
  onSelectResolution,
  onSelectFrameRate,
  onSelectFormat,
  onSelectQuality,
  onChangeCustomBitrate,
  onToggleSmartHdr,
  onQuickSharePreset,
  onStartExport,
}: ExportSettingsViewProps) {
  const dimensionsLabel = formatDimensions(resolution, project.aspectRatio);
  const fpsSubtitle =
    frameRate === 24
      ? 'Cinema cadence'
      : frameRate === 60
        ? 'Ultra-fluid motion'
        : 'Smooth motion';

  return (
    <View style={styles.wrapper}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Project Preview Summary Card (Stitch ExportShare.html) */}
        <View style={styles.summaryCard} testID="export-preview-thumbnail">
          <View style={styles.thumbFrame}>
            <Image
              source={
                project.thumbnailUri
                  ? { uri: project.thumbnailUri }
                  : STITCH_IMAGES.espressoPreview
              }
              style={styles.thumbImg}
              resizeMode="cover"
            />
            <View style={styles.durationPill}>
              <Text style={styles.durationText}>
                {formatDuration(project.durationMs)}
              </Text>
            </View>
          </View>

          <View style={styles.summaryMeta}>
            <Text numberOfLines={1} style={styles.projectTitle}>
              {project.name}
            </Text>
            <Text style={styles.summarySpecs} testID="export-format-mp4">
              {format === 'M4A'
                ? 'Audio Only · AAC (M4A)'
                : `${resolution} · ${frameRate}fps · ${format === 'HEVC' ? 'H.265 (HEVC)' : 'H.264 (MP4)'}`}
            </Text>
            <View style={styles.storageRow}>
              <AppIcon name="storage" size={15} color={colors.primary} />
              <Text testID="export-estimated-size" style={styles.fileSizeText}>
                Est. {formatFileSize(estimatedSizeMb)}
              </Text>
            </View>
          </View>
        </View>

        {/* Quality & Format Controls Card */}
        <View style={styles.controlsCard}>
          {/* Resolution */}
          <View style={styles.controlSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Resolution</Text>
              <Text style={styles.sectionValuePrimary}>{dimensionsLabel}</Text>
            </View>
            <View style={styles.segmentedTrack}>
              {EXPORT_RESOLUTIONS.map(item => {
                const selected = item.id === resolution;
                const isLimited =
                  (item.id === '2K' && !capabilities.supports2K) ||
                  (item.id === '4K' && !capabilities.supports4K);
                return (
                  <Pressable
                    key={item.id}
                    testID={`export-res-${item.id}`}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: selected,
                      disabled: isLimited,
                    }}
                    disabled={isLimited}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectResolution(item.id);
                    }}
                    style={[
                      styles.segmentBtn,
                      selected && styles.segmentBtnActive,
                      isLimited && styles.segmentBtnDisabled,
                    ]}>
                    <Text
                      style={[
                        styles.segmentText,
                        selected && styles.segmentTextActive,
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Frame Rate */}
          <View style={styles.controlSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Frame rate</Text>
              <Text style={styles.sectionSubtitle}>{fpsSubtitle}</Text>
            </View>
            <View style={styles.segmentedTrack}>
              {EXPORT_FRAME_RATES.map(fps => {
                const selected = fps === frameRate;
                const disabled = fps === 60 && !capabilities.supports60Fps;
                return (
                  <Pressable
                    key={fps}
                    testID={`export-fps-${fps}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectFrameRate(fps);
                    }}
                    style={[
                      styles.segmentBtn,
                      selected && styles.segmentBtnActive,
                      disabled && styles.segmentBtnDisabled,
                    ]}>
                    <Text
                      style={[
                        styles.segmentText,
                        selected && styles.segmentTextActive,
                      ]}>
                      {fps} fps
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Quality & Bitrate */}
          <View style={styles.controlSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Quality</Text>
              <Text style={styles.sectionValuePrimary}>
                {resolvedBitrateMbps} Mbps
              </Text>
            </View>
            <View style={styles.segmentedTrack}>
              {EXPORT_QUALITIES.map(preset => {
                const selected = preset.id === quality;
                return (
                  <Pressable
                    key={preset.id}
                    testID={`export-quality-${preset.id}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectQuality(preset.id);
                    }}
                    style={[
                      styles.segmentBtn,
                      selected && styles.segmentBtnActive,
                    ]}>
                    <Text
                      style={[
                        styles.segmentText,
                        selected && styles.segmentTextActive,
                      ]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {quality === 'custom' ? (
              <View style={styles.customBitrateWrap} testID="custom-bitrate-box">
                <Text style={styles.customLabel}>
                  Custom bitrate ({customBitrateMbps} Mbps)
                </Text>
                <View style={styles.segmentedTrack}>
                  {CUSTOM_BITRATE_PRESETS.map(mbps => {
                    const active = customBitrateMbps === mbps;
                    return (
                      <Pressable
                        key={mbps}
                        testID={`custom-bitrate-${mbps}`}
                        onPress={() => {
                          triggerHapticSelection();
                          onChangeCustomBitrate(mbps);
                        }}
                        style={[
                          styles.bitrateBtn,
                          active && styles.segmentBtnActive,
                        ]}>
                        <Text
                          style={[
                            styles.segmentText,
                            active && styles.segmentTextActive,
                          ]}>
                          {mbps}M
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          {/* Format / Codec Selection (MP4 H.264, HEVC H.265, Audio M4A) */}
          {onSelectFormat ? (
            <View style={styles.controlSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Format</Text>
                <Text style={styles.sectionSubtitle}>
                  {format === 'HEVC'
                    ? 'Smaller 4K files'
                    : format === 'M4A'
                      ? 'Audio track only'
                      : 'Universal H.264'}
                </Text>
              </View>
              <View style={styles.segmentedTrack}>
                {EXPORT_FORMATS.map(fmt => {
                  const selected = fmt.id === format;
                  return (
                    <Pressable
                      key={fmt.id}
                      testID={`export-format-opt-${fmt.id}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onSelectFormat(fmt.id);
                      }}
                      style={[
                        styles.segmentBtn,
                        selected && styles.segmentBtnActive,
                      ]}>
                      <Text
                        style={[
                          styles.segmentText,
                          selected && styles.segmentTextActive,
                        ]}>
                        {fmt.label} · {fmt.codecLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Smart HDR Toggle (Stitch ExportShare.html) */}
          <View style={styles.hdrRow}>
            <View style={styles.hdrTextCol}>
              <Text style={styles.sectionTitle}>Smart HDR</Text>
              <Text style={styles.hdrSub}>
                Preserve highlights for social feeds
              </Text>
            </View>
            <Pressable
              testID="export-hdr-toggle"
              accessibilityRole="switch"
              accessibilityState={{ checked: smartHdr }}
              accessibilityLabel="Toggle Smart HDR"
              onPress={() => {
                triggerHapticSelection();
                onToggleSmartHdr?.();
              }}
              style={[styles.switchTrack, smartHdr && styles.switchTrackOn]}>
              <View
                style={[styles.switchThumb, smartHdr && styles.switchThumbOn]}
              />
            </Pressable>
          </View>
        </View>

        {/* Quick Share Destinations (Stitch ExportShare.html) */}
        <View style={styles.quickShareSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.quickShareHeading}>Quick share</Text>
            {quickShareNote ? (
              <Text numberOfLines={1} style={styles.quickShareFeedback}>
                {quickShareNote}
              </Text>
            ) : null}
          </View>

          <View style={styles.quickShareGrid}>
            {QUICK_SHARE_TARGETS.map(item => (
              <Pressable
                key={item.id}
                testID={`quick-share-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => {
                  triggerHapticSelection();
                  onQuickSharePreset?.(item.id);
                }}
                style={({ pressed }) => [
                  styles.shareCard,
                  pressed && styles.shareCardPressed,
                ]}>
                <View
                  style={[
                    styles.shareIconCircle,
                    item.neutral && styles.shareIconCircleNeutral,
                  ]}>
                  <AppIcon
                    name={item.icon}
                    size={17}
                    color={
                      item.neutral
                        ? colors.textPrimary
                        : colors.onSecondaryContainer
                    }
                  />
                </View>
                <Text numberOfLines={1} style={styles.shareLabel}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Primary Export Footer (Stitch ExportShare.html) */}
      <View style={styles.footer}>
        <Pressable
          testID="start-export-button"
          accessibilityRole="button"
          accessibilityLabel={`Export ${resolution} ${format} to device`}
          onPress={() => {
            triggerHapticImpact();
            onStartExport();
          }}
          style={({ pressed }) => [
            styles.exportCtaBtn,
            pressed && styles.exportCtaBtnPressed,
          ]}>
          <AppIcon name="download" size={19} color={colors.onPrimary} />
          <Text style={styles.exportCtaText}>Export to device</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    gap: 18,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    ...shadows.card,
  },
  thumbFrame: {
    width: 64,
    height: 94,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    left: 5,
    bottom: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(25, 28, 27, 0.88)',
  },
  durationText: {
    ...typography.mono,
    fontSize: 10,
    color: '#FFFFFF',
  },
  summaryMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  projectTitle: {
    ...typography.subheading,
    fontSize: 16,
    lineHeight: 21,
    color: colors.textPrimary,
  },
  summarySpecs: {
    ...typography.mono,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  storageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  fileSizeText: {
    ...typography.mono,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  controlsCard: {
    padding: 16,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    gap: 16,
    ...shadows.card,
  },
  controlSection: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sectionValuePrimary: {
    ...typography.mono,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  sectionSubtitle: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  segmentedTrack: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bitrateBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.cardBackground,
    ...shadows.card,
  },
  segmentBtnDisabled: {
    opacity: 0.35,
  },
  segmentText: {
    ...typography.mono,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  customBitrateWrap: {
    marginTop: 4,
    gap: 6,
  },
  customLabel: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  hdrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  hdrTextCol: {
    flex: 1,
    gap: 2,
  },
  hdrSub: {
    ...typography.body,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 4,
    backgroundColor: colors.surfaceContainerHigh,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  switchTrackOn: {
    backgroundColor: colors.primary,
    alignItems: 'flex-end',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.cardBackground,
    ...shadows.card,
  },
  switchThumbOn: {
    backgroundColor: colors.onPrimary,
  },
  quickShareSection: {
    gap: 10,
  },
  quickShareHeading: {
    ...typography.subheading,
    fontSize: 15.5,
    color: colors.textPrimary,
  },
  quickShareFeedback: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primary,
    flexShrink: 1,
  },
  quickShareGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  shareCard: {
    flex: 1,
    minHeight: 72,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...shadows.card,
  },
  shareCardPressed: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  shareIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareIconCircleNeutral: {
    backgroundColor: colors.surfaceContainer,
  },
  shareLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  footer: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
  },
  exportCtaBtn: {
    minHeight: 50,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...shadows.elevated,
  },
  exportCtaBtnPressed: {
    backgroundColor: colors.primaryContainer,
  },
  exportCtaText: {
    ...typography.bodyMedium,
    fontSize: 15,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});
