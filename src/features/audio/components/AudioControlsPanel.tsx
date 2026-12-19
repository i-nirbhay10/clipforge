import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppIcon,
  StudioGradient,
  StudioSlider,
  StudioSliderPreset,
} from '../../../components';
import {
  MAX_TRACK_VOLUME,
  MIN_TRACK_VOLUME,
  TRACK_VOLUME_STEP,
} from '../../../store/slices/projectsSlice';
import { colors, radii, spacing, typography } from '../../../theme';
import { TimelineClip } from '../../../types';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';

interface AudioControlsPanelProps {
  clip: TimelineClip | null;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onChangeSpeed: (speed: number) => void;
  onSplitClip: () => void;
  onChangeFadeIn: (fadeInMs: number) => void;
  onChangeFadeOut: (fadeOutMs: number) => void;
  onTrimStart: (deltaMs: number) => void;
  onTrimEnd: (deltaMs: number) => void;
  onNudgeSync: (nextStartMs: number) => void;
  onDeleteClip: () => void;
}

const VOLUME_PRESETS: readonly StudioSliderPreset[] = [
  { label: '0%', value: MIN_TRACK_VOLUME, testID: 'audio-vol-0' },
  { label: '50%', value: 0.5, testID: 'audio-vol-50' },
  { label: '75%', value: 0.75, testID: 'audio-vol-75' },
  { label: '100%', value: 1, testID: 'audio-vol-100' },
  { label: '125%', value: 1.25, testID: 'audio-vol-125' },
  { label: '150%', value: MAX_TRACK_VOLUME, testID: 'audio-vol-150' },
];
const SPEED_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const FADE_STEPS_MS = [0, 500, 1000, 2000, 3000];

export function AudioControlsPanel({
  clip,
  onChangeVolume,
  onToggleMute,
  onChangeSpeed,
  onSplitClip,
  onChangeFadeIn,
  onChangeFadeOut,
  onTrimStart,
  onTrimEnd,
  onNudgeSync,
  onDeleteClip,
}: AudioControlsPanelProps) {
  const [speedExpanded, setSpeedExpanded] = useState(false);
  const [fadesExpanded, setFadesExpanded] = useState(true);
  const [syncExpanded, setSyncExpanded] = useState(true);

  if (!clip) {
    return (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyIconCircle}>
          <AppIcon name="audio" size={18} color={colors.textSecondary} />
        </View>
        <Text style={styles.emptyText}>
          Tap any audio clip on the timeline above to adjust volume, smooth
          fades, trim points, or sync timing.
        </Text>
      </View>
    );
  }

  const volumePercent = clip.isMuted ? 0 : Math.round(clip.volume * 100);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.container}
      testID="audio-controls-panel">
      {/* Clip Header + Duration + Delete */}
      <View style={styles.topRow}>
        <View style={styles.clipBadgeIcon}>
          <StudioGradient preset="accentSoft" direction="diagonal" />
          <AppIcon name="audio" size={14} color={colors.accent} />
        </View>
        <View style={styles.clipTitleCol}>
          <Text numberOfLines={1} style={styles.clipName}>
            {clip.displayName}
          </Text>
          <Text style={styles.clipMeta}>
            Length {formatTimecode(clip.timelineDurationMs)} ·{' '}
            {clip.playbackSpeed.toFixed(2).replace(/\.00$/, '')}x · At{' '}
            {formatTimecode(clip.timelineStartMs)}
          </Text>
        </View>
        <Pressable
          testID="audio-split-clip"
          accessibilityRole="button"
          accessibilityLabel="Split audio clip"
          onPress={() => {
            triggerHapticImpact();
            onSplitClip();
          }}
          style={({ pressed }) => [
            styles.splitBtn,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="scissors" size={14} color={colors.accent} />
          <Text style={styles.splitBtnText}>Split</Text>
        </Pressable>
        <Pressable
          testID="audio-delete-clip"
          accessibilityRole="button"
          accessibilityLabel="Delete audio clip"
          onPress={() => {
            triggerHapticImpact();
            onDeleteClip();
          }}
          style={({ pressed }) => [
            styles.deleteBtn,
            pressed && styles.btnPressed,
          ]}>
          <StudioGradient preset="danger" direction="diagonal" />
          <AppIcon name="trash" size={15} color={colors.danger} />
        </Pressable>
      </View>

      {/* Volume Control with live 60fps StudioSlider + Quick Presets */}
      <View style={styles.controlBlock}>
        <StudioGradient preset="surfacePanel" direction="vertical" />
        <View style={styles.controlHeader}>
          <View style={styles.headerTitleGroup}>
            <AppIcon
              name={clip.isMuted ? 'volumeMute' : 'volume'}
              size={14}
              color={colors.accent}
            />
            <Text style={styles.controlLabel}>Volume</Text>
          </View>
          <View style={styles.volumeHeaderRight}>
            <Text testID="audio-volume-value" style={styles.controlValue}>
              {volumePercent}%
            </Text>
            <Pressable
              testID="audio-mute-toggle"
              accessibilityRole="button"
              onPress={() => {
                triggerHapticImpact();
                onToggleMute();
              }}
              style={[
                styles.miniPill,
                clip.isMuted && styles.miniPillDanger,
              ]}>
              {clip.isMuted ? (
                <StudioGradient preset="danger" direction="horizontal" />
              ) : null}
              <Text style={styles.miniPillText}>
                {clip.isMuted ? 'Muted' : 'Mute'}
              </Text>
            </Pressable>
          </View>
        </View>

        <StudioSlider
          label="Volume"
          hideHeader
          value={clip.isMuted ? 0 : clip.volume}
          min={MIN_TRACK_VOLUME}
          max={MAX_TRACK_VOLUME}
          step={TRACK_VOLUME_STEP}
          presets={VOLUME_PRESETS}
          formatValue={v => `${Math.round(v * 100)}%`}
          onChange={onChangeVolume}
        />
      </View>

      {/* Expandable Audio Speed Card */}
      <View style={styles.controlBlock}>
        <StudioGradient preset="surfacePanel" direction="vertical" />
        <Pressable
          testID="audio-speed-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: speedExpanded }}
          onPress={() => {
            triggerHapticSelection();
            setSpeedExpanded(prev => !prev);
          }}
          style={styles.controlHeader}>
          <View style={styles.headerTitleGroup}>
            <AppIcon name="gauge" size={13} color={colors.accent} />
            <Text style={styles.controlLabel}>Audio Speed</Text>
          </View>
          <View style={styles.collapseMeta}>
            <Text testID="audio-speed-value" style={styles.controlValue}>
              {clip.playbackSpeed.toFixed(2).replace(/\.00$/, '')}x
            </Text>
            <AppIcon
              name={speedExpanded ? 'chevronDown' : 'chevronUp'}
              size={13}
              color={colors.textSecondary}
            />
          </View>
        </Pressable>

        {speedExpanded ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            {SPEED_STEPS.map(spd => {
              const active = Math.abs(clip.playbackSpeed - spd) < 0.05;
              return (
                <Pressable
                  key={spd}
                  testID={`audio-speed-${Math.round(spd * 100)}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onChangeSpeed(spd);
                  }}
                  style={[styles.chip, active && styles.chipActive]}>
                  {active ? (
                    <StudioGradient preset="accent" direction="diagonal" />
                  ) : null}
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {spd}x
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Expandable Fade In & Fade Out Card */}
      <View style={styles.controlBlock}>
        <StudioGradient preset="surfacePanel" direction="vertical" />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: fadesExpanded }}
          onPress={() => {
            triggerHapticSelection();
            setFadesExpanded(prev => !prev);
          }}
          style={styles.controlHeader}>
          <View style={styles.headerTitleGroup}>
            <AppIcon name="sliders" size={13} color={colors.accent} />
            <Text style={styles.controlLabel}>Fade In &amp; Fade Out</Text>
          </View>
          <View style={styles.collapseMeta}>
            <Text style={styles.controlValue}>
              {(clip.fadeInMs / 1000).toFixed(1)}s /{' '}
              {(clip.fadeOutMs / 1000).toFixed(1)}s
            </Text>
            <AppIcon
              name={fadesExpanded ? 'chevronDown' : 'chevronUp'}
              size={13}
              color={colors.textSecondary}
            />
          </View>
        </Pressable>

        {fadesExpanded ? (
          <View style={styles.fadePairRow}>
            <View style={styles.fadeCol}>
              <View style={styles.controlHeader}>
                <Text style={styles.subLabel}>Fade In</Text>
                <Text testID="audio-fadein-value" style={styles.controlValue}>
                  {(clip.fadeInMs / 1000).toFixed(1)}s
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {FADE_STEPS_MS.map(ms => {
                  const active = clip.fadeInMs === ms;
                  return (
                    <Pressable
                      key={ms}
                      testID={`audio-fadein-${ms}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onChangeFadeIn(ms);
                      }}
                      style={[styles.chip, active && styles.chipActive]}>
                      {active ? (
                        <StudioGradient preset="accent" direction="diagonal" />
                      ) : null}
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {(ms / 1000).toFixed(1)}s
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.fadeCol}>
              <View style={styles.controlHeader}>
                <Text style={styles.subLabel}>Fade Out</Text>
                <Text testID="audio-fadeout-value" style={styles.controlValue}>
                  {(clip.fadeOutMs / 1000).toFixed(1)}s
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {FADE_STEPS_MS.map(ms => {
                  const active = clip.fadeOutMs === ms;
                  return (
                    <Pressable
                      key={ms}
                      testID={`audio-fadeout-${ms}`}
                      onPress={() => {
                        triggerHapticSelection();
                        onChangeFadeOut(ms);
                      }}
                      style={[styles.chip, active && styles.chipActive]}>
                      {active ? (
                        <StudioGradient preset="accent" direction="diagonal" />
                      ) : null}
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {(ms / 1000).toFixed(1)}s
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        ) : null}
      </View>

      {/* Expandable Audio Trimming & Synchronization Controls */}
      <View style={styles.controlBlock}>
        <StudioGradient preset="surfacePanel" direction="vertical" />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: syncExpanded }}
          onPress={() => {
            triggerHapticSelection();
            setSyncExpanded(prev => !prev);
          }}
          style={styles.controlHeader}>
          <View style={styles.headerTitleGroup}>
            <AppIcon name="clock" size={13} color={colors.accent} />
            <Text style={styles.controlLabel}>Trim &amp; Sync Offset</Text>
          </View>
          <View style={styles.collapseMeta}>
            <Text testID="audio-sync-offset" style={styles.controlValue}>
              Offset {formatTimecode(clip.timelineStartMs)}
            </Text>
            <AppIcon
              name={syncExpanded ? 'chevronDown' : 'chevronUp'}
              size={13}
              color={colors.textSecondary}
            />
          </View>
        </Pressable>

        {syncExpanded ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <Pressable
              testID="audio-trim-start-plus"
              onPress={() => {
                triggerHapticImpact();
                onTrimStart(500);
              }}
              style={styles.chip}>
              <Text style={styles.chipText}>Trim In +0.5s</Text>
            </Pressable>
            <Pressable
              testID="audio-trim-end-minus"
              onPress={() => {
                triggerHapticImpact();
                onTrimEnd(-500);
              }}
              style={styles.chip}>
              <Text style={styles.chipText}>Trim Out -0.5s</Text>
            </Pressable>
            <Pressable
              testID="audio-sync-minus-500"
              onPress={() => {
                triggerHapticImpact();
                onNudgeSync(Math.max(0, clip.timelineStartMs - 500));
              }}
              style={styles.chip}>
              <Text style={styles.chipText}>Sync -0.5s</Text>
            </Pressable>
            <Pressable
              testID="audio-sync-snap-zero"
              onPress={() => {
                triggerHapticImpact();
                onNudgeSync(0);
              }}
              style={styles.chip}>
              <Text style={styles.chipText}>Snap 0.0s</Text>
            </Pressable>
            <Pressable
              testID="audio-sync-plus-500"
              onPress={() => {
                triggerHapticImpact();
                onNudgeSync(clip.timelineStartMs + 500);
              }}
              style={styles.chip}>
              <Text style={styles.chipText}>Sync +0.5s</Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  emptyWrap: {
    padding: spacing.lg,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clipBadgeIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  clipTitleCol: {
    flex: 1,
  },
  clipName: {
    ...typography.subheading,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  clipMeta: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.accent,
    marginTop: 1,
  },
  splitBtn: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  splitBtnText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.accent,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnPressed: {
    opacity: 0.78,
  },
  controlBlock: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 11,
    gap: 8,
    overflow: 'hidden',
  },
  controlHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  collapseMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlLabel: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  controlValue: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '600',
    color: colors.accent,
  },
  volumeHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.elevatedSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  miniPillDanger: {
    borderColor: colors.dangerBorder,
  },
  miniPillText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fadePairRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fadeCol: {
    flex: 1,
    backgroundColor: colors.secondaryBackground,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 8,
    gap: 6,
  },
  chipRow: {
    gap: 6,
  },
  chip: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipActive: {
    borderColor: 'rgba(255, 196, 77, 0.55)',
  },
  chipText: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
});
