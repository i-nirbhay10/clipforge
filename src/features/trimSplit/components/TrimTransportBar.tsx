import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import {
  formatTimecode,
  triggerHapticImpact,
  triggerHapticTick,
} from '../../../utils';

interface TrimTransportBarProps {
  currentSourceMs: number;
  selectedDurationMs: number;
  frameRate: 30 | 60;
  isPlaying: boolean;
  isTrimming: boolean;
  onTogglePlay: () => void;
  onStepPrevFrame: () => void;
  onStepNextFrame: () => void;
  onJumpToStart: () => void;
  onJumpToEnd: () => void;
}

export function TrimTransportBar({
  currentSourceMs,
  selectedDurationMs,
  frameRate,
  isPlaying,
  isTrimming,
  onTogglePlay,
  onStepPrevFrame,
  onStepNextFrame,
  onJumpToStart,
  onJumpToEnd,
}: TrimTransportBarProps) {
  return (
    <View style={styles.container}>
      <StudioGradient preset="surfaceHeader" direction="vertical" />

      {/* Duration Readout Row: Current Position & Selected Range */}
      <View style={styles.durationRow}>
        <View style={styles.metricBlock}>
          <AppIcon name="clock" size={12} color={colors.textMuted} />
          <Text style={styles.metricLabel}>POSITION</Text>
          <Text testID="trim-current-duration" style={styles.metricValue}>
            {formatTimecode(currentSourceMs)}
          </Text>
        </View>

        <View
          style={[
            styles.selectedDurationPill,
            isTrimming && styles.selectedDurationPillActive,
          ]}>
          <StudioGradient
            preset={isTrimming ? 'accent' : 'accentSoft'}
            direction="horizontal"
          />
          <Text
            style={[
              styles.selectedLabel,
              isTrimming && styles.selectedTextOnAccent,
            ]}>
            SELECTED
          </Text>
          <Text
            testID="trim-selected-duration"
            style={[
              styles.selectedValue,
              isTrimming && styles.selectedTextOnAccent,
            ]}>
            {formatTimecode(selectedDurationMs)}
          </Text>
        </View>
      </View>

      {/* Playback & Frame-by-Frame Controls */}
      <View style={styles.controlsRow}>
        <Pressable
          testID="trim-jump-start"
          accessibilityRole="button"
          accessibilityLabel="Jump to trim start"
          onPress={() => {
            triggerHapticTick(30);
            onJumpToStart();
          }}
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.btnPressed,
          ]}>
          <Text style={styles.jumpLabel}>IN</Text>
        </Pressable>

        <Pressable
          testID="trim-prev-frame"
          accessibilityRole="button"
          accessibilityLabel="Previous frame"
          onPress={() => {
            triggerHapticTick(30);
            onStepPrevFrame();
          }}
          style={({ pressed }) => [
            styles.frameBtn,
            pressed && styles.btnPressed,
          ]}>
          <AppIcon name="stepBack" size={15} color={colors.textPrimary} />
          <Text style={styles.frameLabel}>-1F</Text>
        </Pressable>

        <Pressable
          testID="trim-play-pause"
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={() => {
            triggerHapticImpact();
            onTogglePlay();
          }}
          style={({ pressed }) => [
            styles.playBtn,
            pressed && styles.btnPressed,
          ]}>
          <StudioGradient
            preset={isPlaying ? 'accent' : 'surfaceTile'}
            direction="diagonal"
          />
          <AppIcon
            name={isPlaying ? 'pause' : 'play'}
            size={18}
            color={isPlaying ? colors.textOnAccent : colors.textPrimary}
          />
        </Pressable>

        <Pressable
          testID="trim-next-frame"
          accessibilityRole="button"
          accessibilityLabel="Next frame"
          onPress={() => {
            triggerHapticTick(30);
            onStepNextFrame();
          }}
          style={({ pressed }) => [
            styles.frameBtn,
            pressed && styles.btnPressed,
          ]}>
          <Text style={styles.frameLabel}>+1F</Text>
          <AppIcon name="stepForward" size={15} color={colors.textPrimary} />
        </Pressable>

        <Pressable
          testID="trim-jump-end"
          accessibilityRole="button"
          accessibilityLabel="Jump to trim end"
          onPress={() => {
            triggerHapticTick(30);
            onJumpToEnd();
          }}
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.btnPressed,
          ]}>
          <Text style={styles.jumpLabel}>OUT</Text>
        </Pressable>
      </View>

      <Text style={styles.fpsHint}>
        Drag orange handles to trim · 1 frame = {Math.round(1000 / frameRate)}ms (
        {frameRate} FPS)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.secondaryBackground,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    overflow: 'hidden',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricLabel: {
    ...typography.overline,
    fontSize: 9.5,
    color: colors.textMuted,
  },
  metricValue: {
    ...typography.mono,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  selectedDurationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  selectedDurationPillActive: {
    borderColor: 'rgba(255, 196, 77, 0.7)',
  },
  selectedLabel: {
    ...typography.overline,
    fontSize: 9.5,
    color: colors.accent,
  },
  selectedValue: {
    ...typography.mono,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  selectedTextOnAccent: {
    color: colors.textOnAccent,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  stepBtn: {
    height: 38,
    minWidth: 44,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpLabel: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  frameBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  frameLabel: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnPressed: {
    opacity: 0.78,
  },
  fpsHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
