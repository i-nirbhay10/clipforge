import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { Project } from '../../../types';
import { formatDuration, formatLastModified } from '../../../utils';

interface ProjectCardProps {
  project: Project;
  onPress: (project: Project) => void;
  onPressActions: (project: Project) => void;
  layout?: 'list' | 'grid';
}

function ProjectCardBase({
  project,
  onPress,
  onPressActions,
  layout = 'list',
}: ProjectCardProps) {
  const clipCount = project.timeline.tracks.reduce(
    (sum, track) => sum + track.clips.length,
    0,
  );
  const isExported = project.status === 'exported';

  if (layout === 'grid') {
    return (
      <Pressable
        testID={`project-card-${project.id}`}
        onPress={() => onPress(project)}
        style={({ pressed }) => [
          styles.gridCard,
          pressed && styles.cardPressed,
        ]}>
        <View style={styles.gridThumbBox}>
          {project.thumbnailUri ? (
            <Image
              source={{ uri: project.thumbnailUri }}
              style={styles.thumbnailImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.thumbnailPlaceholder}>
              <AppIcon name="film" size={24} color={colors.accent} />
              <Text style={styles.ratioTag}>{project.aspectRatio}</Text>
            </View>
          )}

          <View
            style={[
              styles.gridStatusBadge,
              isExported ? styles.exportedBadge : styles.draftBadge,
            ]}>
            <Text
              style={[
                styles.statusBadgeText,
                isExported ? styles.exportedBadgeText : styles.draftBadgeText,
              ]}>
              {isExported ? 'EXPORTED' : 'DRAFT'}
            </Text>
          </View>

          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>
              {formatDuration(project.durationMs)}
            </Text>
          </View>
        </View>

        <View style={styles.gridFooter}>
          <View style={styles.gridTitleCol}>
            <Text numberOfLines={1} style={styles.name}>
              {project.name}
            </Text>
            <Text numberOfLines={1} style={styles.metaText}>
              {formatLastModified(project.updatedAt)} · {project.aspectRatio}
            </Text>
          </View>

          <Pressable
            testID={`project-actions-${project.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Project actions for ${project.name}`}
            hitSlop={10}
            onPress={() => onPressActions(project)}
            style={({ pressed }) => [
              styles.menuButton,
              pressed && styles.menuButtonPressed,
            ]}>
            <AppIcon
              name="moreVertical"
              size={17}
              color={colors.cliporaTextMuted}
            />
          </Pressable>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      testID={`project-card-${project.id}`}
      onPress={() => onPress(project)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}>
      <View style={styles.thumbnailBox}>
        {project.thumbnailUri ? (
          <Image
            source={{ uri: project.thumbnailUri }}
            style={styles.thumbnailImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.thumbnailPlaceholder}>
            <AppIcon name="film" size={22} color={colors.accent} />
            <Text style={styles.ratioTag}>{project.aspectRatio}</Text>
          </View>
        )}
        <View style={styles.durationBadge}>
          <Text style={styles.durationText}>
            {formatDuration(project.durationMs)}
          </Text>
        </View>
      </View>

      <View style={styles.metaColumn}>
        <View style={styles.titleRow}>
          <Text numberOfLines={1} style={styles.name}>
            {project.name}
          </Text>
          <View
            style={[
              styles.statusPill,
              isExported ? styles.exportedBadge : styles.draftBadge,
            ]}>
            <Text
              style={[
                styles.statusBadgeText,
                isExported ? styles.exportedBadgeText : styles.draftBadgeText,
              ]}>
              {isExported ? 'EXPORTED' : 'DRAFT'}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>
            Edited {formatLastModified(project.updatedAt)}
          </Text>
          <View style={styles.dot} />
          <Text style={styles.metaText}>
            {formatDuration(project.durationMs)}
          </Text>
        </View>

        <Text style={styles.specsText}>
          {project.aspectRatio} · {project.frameRate} FPS
          {clipCount > 0
            ? ` · ${clipCount} ${clipCount === 1 ? 'clip' : 'clips'}`
            : ''}
        </Text>
      </View>

      <Pressable
        testID={`project-actions-${project.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Project actions for ${project.name}`}
        hitSlop={10}
        onPress={() => onPressActions(project)}
        style={({ pressed }) => [
          styles.menuButton,
          pressed && styles.menuButtonPressed,
        ]}>
        <AppIcon name="moreVertical" size={18} color={colors.cliporaTextMuted} />
      </Pressable>
    </Pressable>
  );
}

export const ProjectCard = React.memo(ProjectCardBase);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 10,
    gap: 10,
    marginBottom: 10,
    ...shadows.card,
  },
  gridCard: {
    flex: 1,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
    marginBottom: 10,
    ...shadows.card,
  },
  cardPressed: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.elevatedSurface,
  },
  thumbnailBox: {
    width: 72,
    height: 54,
    borderRadius: radii.xs,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  gridThumbBox: {
    height: 92,
    backgroundColor: colors.secondaryBackground,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  ratioTag: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  gridStatusBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  statusPill: {
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
  },
  draftBadge: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  exportedBadge: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
  },
  statusBadgeText: {
    ...typography.overline,
    fontSize: 9,
  },
  draftBadgeText: {
    color: colors.accent,
  },
  exportedBadgeText: {
    color: colors.success,
  },
  durationBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: colors.scrimDark,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  durationText: {
    ...typography.mono,
    fontSize: 10,
    color: '#FFFFFF',
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.sm,
    paddingRight: 4,
    paddingVertical: spacing.xs,
  },
  gridTitleCol: {
    flex: 1,
    gap: 2,
  },
  metaColumn: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.subheading,
    fontSize: 14,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.textMuted,
    marginHorizontal: 6,
  },
  specsText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  menuButton: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonPressed: {
    backgroundColor: colors.elevatedSurface,
  },
});
