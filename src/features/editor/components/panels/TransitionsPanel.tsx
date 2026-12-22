import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioSlider } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import { TimelineClip } from '../../../../types';
import { triggerHapticSelection } from '../../../../utils';
import { panelStyles } from './panelStyles';
import { MiniTransitionThumb } from './VisualThumbnails';

interface TransitionsPanelProps {
  videoClips: TimelineClip[];
  selectedClip: TimelineClip | null;
  onApplyTransition: (
    targetClipId: string,
    transitionType: string,
    durationMs: number,
  ) => void;
  onOpenTransitionsStudio: (targetClipId?: string) => void;
}

const INLINE_TRANSITIONS = [
  { id: 'none', label: 'Cut' },
  { id: 'fade', label: 'Fade' },
  { id: 'slideLeft', label: 'Slide' },
  { id: 'zoomIn', label: 'Zoom' },
  { id: 'whipBlur', label: 'Whip' },
  { id: 'flashWhite', label: 'Flash' },
  { id: 'cube3d', label: '3D Flip' },
] as const;

export const TransitionsPanel = React.memo(function TransitionsPanelImpl({
  videoClips,
  selectedClip,
  onApplyTransition,
  onOpenTransitionsStudio,
}: TransitionsPanelProps) {
  // Transitions live on the incoming clip (index >= 1)
  const targetClip =
    selectedClip && videoClips.findIndex(c => c.id === selectedClip.id) >= 1
      ? selectedClip
      : videoClips[1] ?? null;

  const activeType = targetClip?.transitionIn?.type ?? 'none';
  const durationMs = targetClip?.transitionIn?.durationMs ?? 700;

  return (
    <View style={panelStyles.stack}>
      {!targetClip ? (
        <View style={panelStyles.sectionCard}>
          <View style={panelStyles.sectionTitleRow}>
            <AppIcon name="transition" size={14} color={colors.primary} />
            <Text style={panelStyles.sectionTitle}>Add a Second Clip</Text>
          </View>
          <Text style={panelStyles.helperText}>
            Split this clip or import another video to unlock transitions between
            adjacent cuts.
          </Text>
        </View>
      ) : (
        <>
          <View style={panelStyles.sectionGroup}>
            <View style={panelStyles.sectionEyebrowRow}>
              <Text style={panelStyles.sectionEyebrow}>Cut Style</Text>
              <Text style={panelStyles.sectionHint}>Applied to incoming cut</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={panelStyles.horizontalRow}>
            {INLINE_TRANSITIONS.map(item => {
              const active = activeType === item.id;
              return (
                <Pressable
                  key={item.id}
                  testID={`quick-transition-${item.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onApplyTransition(targetClip.id, item.id, durationMs);
                  }}
                  style={[styles.card, active && styles.cardActive]}>
                  <View style={styles.thumbWrap}>
                    <MiniTransitionThumb type={item.id} active={active} />
                    {active ? (
                      <View style={panelStyles.thumbCheckBadge}>
                        <AppIcon name="check" size={9} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    style={[styles.label, active && styles.labelActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          </View>

          <View style={panelStyles.sectionCard}>
            <StudioSlider
              testID="quick-transition-duration"
              label="Blend Duration"
              icon="transition"
              value={durationMs / 1000}
              min={0.2}
              max={2.0}
              step={0.1}
              disabled={activeType === 'none'}
              formatValue={v => `${v.toFixed(1)}s`}
              onChange={sec =>
                onApplyTransition(
                  targetClip.id,
                  activeType,
                  Math.round(sec * 1000),
                )
              }
            />
          </View>
        </>
      )}

      <Pressable
        testID="open-transitions-studio"
        onPress={() => {
          triggerHapticSelection();
          onOpenTransitionsStudio(targetClip?.id);
        }}
        style={panelStyles.studioLinkBtn}>
        <View style={panelStyles.sectionTitleRow}>
          <AppIcon
            name="transition"
            size={14}
            color={colors.onSecondaryContainer}
          />
          <Text style={panelStyles.studioLinkText}>
            Preview All Cuts &amp; Apply Across Timeline
          </Text>
        </View>
        <AppIcon
          name="chevronRight"
          size={15}
          color={colors.onSecondaryContainer}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 68,
    padding: 4,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  cardActive: {
    borderColor: colors.ochre,
    backgroundColor: colors.cardBackground,
  },
  thumbWrap: {
    position: 'relative',
  },
  label: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  labelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
