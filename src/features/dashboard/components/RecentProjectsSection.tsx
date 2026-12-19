import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { Project } from '../../../types';
import {
  formatDuration,
  formatLastModified,
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';

interface RecentProjectsSectionProps {
  projects: Project[];
  onOpenProject: (project: Project) => void;
  onPressActions: (project: Project) => void;
  onPressCreateNew: () => void;
  onPressViewAll: () => void;
}

function getClipCount(project: Project): number {
  return project.timeline.tracks.reduce(
    (sum, track) => sum + track.clips.length,
    0,
  );
}

export function RecentProjectsSection({
  projects,
  onOpenProject,
  onPressActions,
  onPressCreateNew,
  onPressViewAll,
}: RecentProjectsSectionProps) {
  const featured = projects[0] ?? null;
  const secondary = projects.slice(1, 3);
  const draftCount = projects.filter(p => p.status !== 'exported').length;
  const countLabel =
    projects.length === 0
      ? '0 drafts'
      : `${draftCount || projects.length} ${
          (draftCount || projects.length) === 1 ? 'draft' : 'drafts'
        }`;

  return (
    <View style={styles.section} testID="recent-projects-section">
      {/* Section Header */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Recent projects</Text>
        <Pressable
          testID="recent-projects-count-link"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => {
            triggerHapticSelection();
            onPressViewAll();
          }}>
          <Text style={styles.countText}>{countLabel}</Text>
        </Pressable>
      </View>

      {!featured ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrap}>
            <AppIcon name="layers" size={18} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>No recent projects yet</Text>
          <Text style={styles.emptyBody}>
            Tap New project above or choose a starter template below to begin.
          </Text>
          <AppButton
            label="Create Project"
            icon="plus"
            variant="secondary"
            onPress={onPressCreateNew}
            style={styles.emptyBtn}
          />
        </View>
      ) : (
        <>
          {/* Featured Active Draft Card */}
          <Pressable
            testID={`project-card-${featured.id}`}
            onPress={() => {
              triggerHapticSelection();
              onOpenProject(featured);
            }}
            onLongPress={() => onPressActions(featured)}
            style={({ pressed }) => [
              styles.featuredCard,
              pressed && styles.cardPressed,
            ]}>
            <View style={styles.featuredThumb}>
              {featured.thumbnailUri ? (
                <Image
                  source={{ uri: featured.thumbnailUri }}
                  style={styles.thumbImg}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.thumbFallback}>
                  <AppIcon name="film" size={20} color={colors.primary} />
                </View>
              )}
              <View style={styles.featuredDurationPill}>
                <Text style={styles.durationText}>
                  {formatDuration(featured.durationMs)}
                </Text>
              </View>
            </View>

            <View style={styles.featuredMetaCol}>
              <View style={styles.featuredMetaTop}>
                <View style={styles.ratioPill}>
                  <Text style={styles.ratioPillText}>
                    {featured.aspectRatio}
                  </Text>
                </View>
                <Text numberOfLines={1} style={styles.editedText}>
                  Edited {formatLastModified(featured.updatedAt)}
                </Text>
              </View>

              <Text numberOfLines={1} style={styles.featuredTitle}>
                {featured.name}
              </Text>

              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(
                          100,
                          Math.max(22, getClipCount(featured) * 24),
                        )}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.clipsMeta}>
                  {getClipCount(featured)}{' '}
                  {getClipCount(featured) === 1 ? 'clip' : 'clips'}
                </Text>
              </View>
            </View>

            <View style={styles.featuredActionsCol}>
              <Pressable
                testID={`resume-project-${featured.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Resume ${featured.name}`}
                onPress={() => {
                  triggerHapticImpact();
                  onOpenProject(featured);
                }}
                style={({ pressed }) => [
                  styles.playCircle,
                  pressed && styles.playCirclePressed,
                ]}>
                <AppIcon name="play" size={18} color={colors.onPrimary} />
              </Pressable>

              <Pressable
                testID={`project-actions-${featured.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Project actions for ${featured.name}`}
                hitSlop={8}
                onPress={() => {
                  triggerHapticSelection();
                  onPressActions(featured);
                }}
                style={styles.moreBtn}>
                <AppIcon
                  name="moreVertical"
                  size={15}
                  color={colors.textMuted}
                />
              </Pressable>
            </View>
          </Pressable>

          {/* Secondary Drafts 2-Column Grid */}
          {secondary.length > 0 ? (
            <View style={styles.secondaryGrid}>
              {secondary.map(project => (
                <Pressable
                  key={project.id}
                  testID={`project-card-${project.id}`}
                  onPress={() => {
                    triggerHapticSelection();
                    onOpenProject(project);
                  }}
                  onLongPress={() => onPressActions(project)}
                  style={({ pressed }) => [
                    styles.secondaryCard,
                    pressed && styles.cardPressed,
                  ]}>
                  <View style={styles.secondaryThumb}>
                    {project.thumbnailUri ? (
                      <Image
                        source={{ uri: project.thumbnailUri }}
                        style={styles.thumbImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.thumbFallback}>
                        <AppIcon name="film" size={20} color={colors.primary} />
                      </View>
                    )}
                    <View style={styles.secondaryDurationPill}>
                      <Text style={styles.durationText}>
                        {formatDuration(project.durationMs)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.secondaryFooter}>
                    <View style={styles.secondaryCopy}>
                      <Text numberOfLines={1} style={styles.secondaryTitle}>
                        {project.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.secondaryMeta}>
                        {project.aspectRatio} ·{' '}
                        {formatLastModified(project.updatedAt)}
                      </Text>
                    </View>
                    <Pressable
                      testID={`project-actions-${project.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Project actions for ${project.name}`}
                      hitSlop={8}
                      onPress={() => onPressActions(project)}
                      style={styles.secondaryMoreBtn}>
                      <AppIcon
                        name="moreVertical"
                        size={14}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </View>
                </Pressable>
              ))}
              {secondary.length === 1 ? (
                <View style={styles.secondarySpacer} />
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: spacing.lg,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.subheading,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  countText: {
    ...typography.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  featuredCard: {
    padding: 12,
    borderRadius: radii.lg,
    backgroundColor: colors.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.elevated,
  },
  cardPressed: {
    opacity: 0.9,
  },
  featuredThumb: {
    width: 64,
    height: 92,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  featuredDurationPill: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(46, 49, 47, 0.9)',
  },
  durationText: {
    ...typography.mono,
    fontSize: 10,
    color: '#EFF1EE',
  },
  featuredMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  featuredMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratioPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  ratioPillText: {
    ...typography.mono,
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.onSecondaryContainer,
  },
  editedText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
    flexShrink: 1,
  },
  featuredTitle: {
    ...typography.subheading,
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  clipsMeta: {
    ...typography.mono,
    fontSize: 11,
    color: colors.textSecondary,
  },
  featuredActionsCol: {
    alignItems: 'center',
    gap: 4,
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  playCirclePressed: {
    backgroundColor: colors.primaryContainer,
  },
  moreBtn: {
    width: 28,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryCard: {
    flex: 1,
    padding: 8,
    borderRadius: radii.lg,
    backgroundColor: colors.cardBackground,
    gap: 8,
    ...shadows.card,
  },
  secondaryThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
  },
  secondaryDurationPill: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(46, 49, 47, 0.9)',
  },
  secondaryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  secondaryCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  secondaryTitle: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  secondaryMeta: {
    ...typography.mono,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  secondaryMoreBtn: {
    width: 24,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondarySpacer: {
    flex: 1,
  },
  emptyCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    ...shadows.card,
  },
  emptyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    ...typography.subheading,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 3,
  },
  emptyBody: {
    ...typography.body,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 250,
    marginBottom: 12,
  },
  emptyBtn: {
    minWidth: 144,
  },
});
