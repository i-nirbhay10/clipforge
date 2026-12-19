import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import { formatTimecode } from '../../../utils';

interface VoiceoverRecorderPanelProps {
  isRecording: boolean;
  elapsedMs: number;
  statusMessage: string | null;
  onStartRecord: () => void;
  onStopAndSave: () => void;
  onCancel: () => void;
}

export function VoiceoverRecorderPanel({
  isRecording,
  elapsedMs,
  statusMessage,
  onStartRecord,
  onStopAndSave,
  onCancel,
}: VoiceoverRecorderPanelProps) {
  return (
    <View style={styles.card} testID="voiceover-panel">
      <View style={styles.recHeader}>
        <View style={[styles.recDot, isRecording && styles.recDotLive]} />
        <Text style={styles.recTitle}>
          {isRecording ? 'Recording Voiceover...' : 'Studio Voiceover'}
        </Text>
      </View>

      <Text testID="voiceover-timer" style={styles.timer}>
        {formatTimecode(elapsedMs)}
      </Text>

      <Text style={styles.hint}>
        {statusMessage ??
          (isRecording
            ? 'Recording local AAC audio directly to your timeline.'
            : 'Tap Record to capture voice narration onto Track A1.')}
      </Text>

      <View style={styles.btnRow}>
        {isRecording ? (
          <>
            <Pressable
              testID="voiceover-cancel"
              onPress={onCancel}
              style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              testID="voiceover-stop"
              onPress={onStopAndSave}
              style={styles.stopBtn}>
              <View style={styles.stopSquare} />
              <Text style={styles.primaryText}>Stop &amp; Add</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            testID="voiceover-start"
            onPress={onStartRecord}
            style={styles.recordBtn}>
            <View style={styles.recordInnerDot} />
            <Text style={styles.primaryText}>Start Recording</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

interface ExtractAudioPanelProps {
  videoClips: TimelineClip[];
  onExtractClip: (videoClipId: string) => void;
}

export function ExtractAudioPanel({
  videoClips,
  onExtractClip,
}: ExtractAudioPanelProps) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.extractWrap}
      testID="extract-audio-panel">
      <Text style={styles.extractTitle}>Extract Audio from Video</Text>
      <Text style={styles.extractSub}>
        Detaches audio onto Track A1 non-destructively while muting the original
        video lane.
      </Text>

      {videoClips.length === 0 ? (
        <View style={styles.emptyExtract}>
          <Text style={styles.hint}>
            No video clips in this project yet. Import a video to extract its
            audio track.
          </Text>
        </View>
      ) : (
        videoClips.map((clip, idx) => (
          <View key={clip.id} style={styles.extractRow}>
            <View style={styles.extractIcon}>
              <AppIcon name="film" size={16} color={colors.accent} />
            </View>
            <View style={styles.extractInfo}>
              <Text numberOfLines={1} style={styles.extractName}>
                {idx + 1}. {clip.displayName}
              </Text>
              <Text style={styles.extractMeta}>
                {formatTimecode(clip.timelineDurationMs)}
                {clip.isMuted ? ' · Video muted' : ''}
              </Text>
            </View>
            <Pressable
              testID={`extract-audio-clip-${clip.id}`}
              onPress={() => onExtractClip(clip.id)}
              style={styles.extractBtn}>
              <Text style={styles.extractBtnText}>Extract</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.cliporaSurface,
    borderWidth: 1,
    borderColor: colors.cliporaGlassBorder,
    alignItems: 'center',
  },
  recHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xs,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.textMuted,
  },
  recDotLive: {
    backgroundColor: colors.danger,
  },
  recTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
  },
  timer: {
    ...typography.mono,
    fontSize: 32,
    lineHeight: 38,
    color: colors.textPrimary,
    marginVertical: spacing.xs,
  },
  hint: {
    ...typography.caption,
    color: colors.cliporaTextMuted,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  btnRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  recordBtn: {
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.gradientPurple,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordInnerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  stopBtn: {
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopSquare: {
    width: 11,
    height: 11,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  cancelBtn: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.cliporaBg,
    borderWidth: 1,
    borderColor: colors.cliporaGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    ...typography.bodyMedium,
    fontSize: 13,
    color: colors.cliporaTextMuted,
  },
  primaryText: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  extractWrap: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  extractTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
  },
  extractSub: {
    ...typography.caption,
    color: colors.cliporaTextMuted,
    marginBottom: spacing.xs,
  },
  emptyExtract: {
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.cliporaSurface,
    alignItems: 'center',
  },
  extractRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cliporaSurface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  extractIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extractInfo: {
    flex: 1,
  },
  extractName: {
    ...typography.bodyMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  extractMeta: {
    ...typography.mono,
    fontSize: 11,
    color: colors.cliporaTextMuted,
  },
  extractBtn: {
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.gradientPurple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extractBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
