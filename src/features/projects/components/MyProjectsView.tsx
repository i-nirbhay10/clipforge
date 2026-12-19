import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { Project } from '../../../types';
import { ProjectCard } from './ProjectCard';

export type ProjectStatusFilter = 'all' | 'draft' | 'exported';
export type ProjectSortBy = 'recent' | 'oldest' | 'name';
export type ProjectViewMode = 'list' | 'grid';

interface MyProjectsViewProps {
  projects: Project[];
  onCreateNewProject: () => void;
  onOpenProject: (project: Project) => void;
  onOpenProjectActions: (project: Project) => void;
}

const SORT_OPTIONS: readonly { id: ProjectSortBy; label: string }[] = [
  { id: 'recent', label: 'Recent' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'name', label: 'Name' },
] as const;

export function MyProjectsView({
  projects,
  onCreateNewProject,
  onOpenProject,
  onOpenProjectActions,
}: MyProjectsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatusFilter>('all');
  const [sortBy, setSortBy] = useState<ProjectSortBy>('recent');
  const [viewMode, setViewMode] = useState<ProjectViewMode>('list');

  const draftCount = useMemo(
    () => projects.filter(p => p.status !== 'exported').length,
    [projects],
  );
  const exportedCount = useMemo(
    () => projects.filter(p => p.status === 'exported').length,
    [projects],
  );

  const visibleProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = projects.filter(project => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'exported'
            ? project.status === 'exported'
            : project.status !== 'exported';
      const matchesQuery =
        query.length === 0 || project.name.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return a.updatedAt - b.updatedAt;
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [projects, searchQuery, sortBy, statusFilter]);

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      {/* Heading + Create New Project Button */}
      <View style={styles.titleRow}>
        <View>
          <Text testID="my-projects-heading" style={styles.heading}>
            My Projects
          </Text>
          <Text style={styles.subtitle}>
            {projects.length} total · {draftCount} draft · {exportedCount}{' '}
            exported
          </Text>
        </View>

        <Pressable
          testID="projects-create-new-button"
          accessibilityRole="button"
          accessibilityLabel="Create New Project"
          onPress={onCreateNewProject}
          style={({ pressed }) => [
            styles.newBtn,
            pressed && styles.newBtnPressed,
          ]}>
          <AppIcon name="plus" size={16} color={colors.textOnAccent} />
          <Text style={styles.newBtnLabel}>New Project</Text>
        </Pressable>
      </View>

      {/* Search Bar + Grid / List View Toggle */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <AppIcon name="search" size={16} color={colors.cliporaTextMuted} />
          <TextInput
            testID="projects-search-input"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search projects..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              testID="projects-clear-search"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => setSearchQuery('')}>
              <AppIcon name="close" size={14} color={colors.cliporaTextMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.viewToggle} accessibilityRole="radiogroup">
          <Pressable
            testID="projects-view-list"
            accessibilityRole="radio"
            accessibilityLabel="List view"
            accessibilityState={{ checked: viewMode === 'list' }}
            onPress={() => setViewMode('list')}
            style={[
              styles.toggleBtn,
              viewMode === 'list' && styles.toggleBtnActive,
            ]}>
            <AppIcon
              name="list"
              size={16}
              color={viewMode === 'list' ? colors.textOnAccent : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            testID="projects-view-grid"
            accessibilityRole="radio"
            accessibilityLabel="Grid view"
            accessibilityState={{ checked: viewMode === 'grid' }}
            onPress={() => setViewMode('grid')}
            style={[
              styles.toggleBtn,
              viewMode === 'grid' && styles.toggleBtnActive,
            ]}>
            <AppIcon
              name="grid"
              size={16}
              color={viewMode === 'grid' ? colors.textOnAccent : colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {/* Status Filters (All / Draft / Exported) + Sort By (Recent / Oldest / Name) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}>
        {(
          [
            { id: 'all', label: `All (${projects.length})` },
            { id: 'draft', label: `Drafts (${draftCount})` },
            { id: 'exported', label: `Exported (${exportedCount})` },
          ] as const
        ).map(item => {
          const active = statusFilter === item.id;
          return (
            <Pressable
              key={item.id}
              testID={`projects-status-${item.id}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setStatusFilter(item.id)}
              style={[styles.filterChip, active && styles.filterChipActive]}>
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}

        <View style={styles.sortDivider} />

        {SORT_OPTIONS.map(opt => {
          const active = sortBy === opt.id;
          return (
            <Pressable
              key={opt.id}
              testID={`projects-sort-${opt.id}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setSortBy(opt.id)}
              style={[styles.sortChip, active && styles.sortChipActive]}>
              <Text
                style={[
                  styles.sortChipText,
                  active && styles.sortChipTextActive,
                ]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyCard} testID="projects-empty-state">
      <View style={styles.emptyIcon}>
        <AppIcon name="folder" size={26} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>
        {searchQuery.trim()
          ? 'No matching projects'
          : statusFilter === 'exported'
            ? 'No exported videos yet'
            : 'No projects yet'}
      </Text>
      <Text style={styles.emptyBody}>
        {searchQuery.trim()
          ? 'Try a different project title or clear your search filter.'
          : statusFilter === 'exported'
            ? 'Projects appear here automatically once you export them.'
            : 'Create your first Clipora project to start editing locally.'}
      </Text>
      {searchQuery.trim() ? (
        <AppButton
          label="Clear Search"
          variant="secondary"
          onPress={() => setSearchQuery('')}
        />
      ) : (
        <AppButton
          label="Create New Project"
          icon="plus"
          onPress={onCreateNewProject}
        />
      )}
    </View>
  );

  return (
    <FlatList
      key={`my-projects-${viewMode}`}
      data={visibleProjects}
      keyExtractor={item => item.id}
      numColumns={viewMode === 'grid' ? 2 : 1}
      columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={renderEmpty}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <ProjectCard
          project={item}
          layout={viewMode}
          onPress={onOpenProject}
          onPressActions={onOpenProjectActions}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  gridRow: {
    gap: spacing.sm,
  },
  headerBlock: {
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heading: {
    ...typography.display,
    fontSize: 19,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.cliporaTextMuted,
    marginTop: 1,
  },
  newBtn: {
    height: 33,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  newBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  newBtnLabel: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchBox: {
    flex: 1,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body,
    fontSize: 12,
    paddingVertical: 0,
  },
  viewToggle: {
    flexDirection: 'row',
    height: 36,
    padding: 3,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleBtn: {
    width: 32,
    borderRadius: radii.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnActive: {
    backgroundColor: colors.accent,
  },
  filtersRow: {
    alignItems: 'center',
    gap: 5,
  },
  filterChip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  filterChipText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.accent,
    fontWeight: '700',
  },
  sortDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border,
    marginHorizontal: 4,
  },
  sortChip: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
  },
  sortChipActive: {
    backgroundColor: colors.elevatedSurface,
    borderColor: colors.accentBorder,
  },
  sortChipText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  sortChipTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  emptyCard: {
    marginTop: spacing.sm,
    backgroundColor: colors.cardBackground,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  emptyBody: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: spacing.md,
  },
});
