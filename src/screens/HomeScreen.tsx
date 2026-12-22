import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '../components';
import {
  AudioCatalogTrack,
  ensureCatalogTrackAudioUri,
  getCachedCatalogTrackAudioUri,
  hasNativeCatalogAudioSynth,
  resolvePlayableCatalogTrackUri,
} from '../features/audio';
import {
  AudioDiscoveryTabView,
  BottomTabBar,
  DashboardHeader,
  DashboardTab,
  MainActionsHero,
  ProfileTabView,
  RecentProjectsSection,
} from '../features/dashboard';
import {
  CreateProjectModal,
  MyProjectsView,
  ProjectActionsModal,
  RenameProjectModal,
} from '../features/projects';
import {
  HomeTemplatesStrip,
  TemplatesTabView,
  VideoTemplateItem,
} from '../features/templates';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  addAudioTrackClip,
  addTextOverlay,
  attachClipMediaSourceUri,
  createProject,
  deleteProject,
  duplicateProject,
  renameProject,
  setActiveProject,
} from '../store/slices/projectsSlice';
import { colors, radii, spacing, typography, useAppTheme } from '../theme';
import { AspectRatioPreset, Project } from '../types';
import { generateId } from '../utils';

type Props = RootStackScreenProps<'Home'>;

export function HomeScreen({ navigation }: Props) {
  const { colors: themeColors } = useAppTheme();
  const dispatch = useAppDispatch();
  const projects = useAppSelector(state => state.projects.items);

  const [activeTab, setActiveTab] = useState<DashboardTab>('home');
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [isCreateModalVisible, setCreateModalVisible] = useState(false);
  const [selectedProjectForActions, setSelectedProjectForActions] =
    useState<Project | null>(null);
  const [projectBeingRenamed, setProjectBeingRenamed] =
    useState<Project | null>(null);

  const sortedProjects = useMemo(
    () => [...projects].sort((a, b) => b.updatedAt - a.updatedAt),
    [projects],
  );

  const draftsCount = useMemo(
    () => projects.filter(project => project.status !== 'exported').length,
    [projects],
  );
  const exportedCount = useMemo(
    () => projects.filter(project => project.status === 'exported').length,
    [projects],
  );

  const handleCreateProject = (params: {
    name: string;
    aspectRatio: AspectRatioPreset;
    frameRate: 30 | 60;
  }) => {
    const action = dispatch(createProject(params));
    setCreateModalVisible(false);
    navigation.navigate('Editor', { projectId: action.payload.id });
  };

  const handleUseTemplate = (template: VideoTemplateItem) => {
    const action = dispatch(
      createProject({
        name: template.title,
        aspectRatio: template.aspectRatio,
        frameRate: template.frameRate,
      }),
    );
    const projectId = action.payload.id;
    dispatch(
      addTextOverlay({
        projectId,
        content: template.defaultTitleText,
        startMs: 0,
        durationMs: Math.min(4000, template.durationMs),
        color: template.defaultTitleColor,
        isCaption: false,
      }),
    );
    const audioClipId = generateId('aud');
    const cachedUri = getCachedCatalogTrackAudioUri(template.audioTrackId);
    dispatch(
      addAudioTrackClip({
        projectId,
        clipId: audioClipId,
        title: template.audioTitle,
        startMs: 0,
        durationMs: template.audioDurationMs,
        sourceUri: cachedUri,
      }),
    );
    if (!cachedUri && hasNativeCatalogAudioSynth()) {
      ensureCatalogTrackAudioUri({
        trackId: template.audioTrackId,
        bpm: template.audioBpm,
        durationMs: template.audioDurationMs,
        synthStyle: template.audioSynthStyle,
      })
        .then(audioUri => {
          if (audioUri) {
            dispatch(
              attachClipMediaSourceUri({
                projectId,
                clipId: audioClipId,
                sourceUri: audioUri,
              }),
            );
          }
        })
        .catch(() => {});
    }
    navigation.navigate('Editor', { projectId });
  };

  const handleUseAudioFromHome = (track: AudioCatalogTrack) => {
    const latest = sortedProjects[0];
    const targetProjectId = latest
      ? latest.id
      : dispatch(
          createProject({
            name: `${track.title} Cut`,
            aspectRatio: '9:16',
            frameRate: 30,
          }),
        ).payload.id;

    const audioClipId = generateId('aud');
    const cachedUri = getCachedCatalogTrackAudioUri(track.id);
    dispatch(
      addAudioTrackClip({
        projectId: targetProjectId,
        clipId: audioClipId,
        title: track.title,
        startMs: 0,
        durationMs: track.durationMs,
        sourceUri: cachedUri,
      }),
    );
    if (!cachedUri && hasNativeCatalogAudioSynth()) {
      resolvePlayableCatalogTrackUri(track)
        .then(uri => {
          if (uri) {
            dispatch(
              attachClipMediaSourceUri({
                projectId: targetProjectId,
                clipId: audioClipId,
                sourceUri: uri,
              }),
            );
          }
        })
        .catch(() => {});
    }

    navigation.navigate('AudioEditor', {
      projectId: targetProjectId,
      initialMode: 'music',
    });
  };

  const handleVoiceoverShortcut = () => {
    const latest = sortedProjects[0];
    if (latest) {
      navigation.navigate('AudioEditor', {
        projectId: latest.id,
        initialMode: 'voiceover',
      });
      return;
    }
    const created = dispatch(
      createProject({
        name: 'Voiceover Draft',
        aspectRatio: '9:16',
        frameRate: 30,
      }),
    );
    navigation.navigate('AudioEditor', {
      projectId: created.payload.id,
      initialMode: 'voiceover',
    });
  };

  const handleOpenProject = (project: Project) => {
    dispatch(setActiveProject(project.id));
    navigation.navigate('Editor', { projectId: project.id });
  };

  const handleRequestRename = (project: Project) => {
    setSelectedProjectForActions(null);
    setProjectBeingRenamed(project);
  };

  const handleSaveRename = (newName: string) => {
    if (!projectBeingRenamed) {
      return;
    }
    dispatch(
      renameProject({ projectId: projectBeingRenamed.id, name: newName }),
    );
    setProjectBeingRenamed(null);
  };

  const handleDuplicate = (project: Project) => {
    setSelectedProjectForActions(null);
    dispatch(duplicateProject({ projectId: project.id }));
  };

  const handleRequestDelete = (project: Project) => {
    setSelectedProjectForActions(null);
    Alert.alert(
      'Delete Project',
      `Delete "${project.name}"? Original media files on your device will never be modified or deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => dispatch(deleteProject({ projectId: project.id })),
        },
      ],
    );
  };

  const handleSelectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab === 'home') {
      setShowAllProjects(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: themeColors.background }]}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.body}>
          {activeTab === 'home' && !showAllProjects ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}>
              {/* 1. Stitch Top Brand Header */}
              <DashboardHeader
                onPressSearch={() => setShowAllProjects(true)}
                onPressSettings={() => setActiveTab('profile')}
              />

              {/* 2. Stitch Hero Studio Launcher */}
              <MainActionsHero
                onPressNewProject={() => setCreateModalVisible(true)}
                onPressImportVideo={() =>
                  navigation.navigate('MediaPicker', {
                    mode: 'createProject',
                    initialTab: 'videos',
                  })
                }
                onPressCreateFromPhotos={() =>
                  navigation.navigate('MediaPicker', {
                    mode: 'createProject',
                    initialTab: 'photos',
                  })
                }
                onPressVoiceover={handleVoiceoverShortcut}
              />

              {/* 3. Stitch Recent Projects (Featured Draft + 2-Column Secondary Drafts) */}
              <RecentProjectsSection
                projects={sortedProjects}
                onOpenProject={handleOpenProject}
                onPressActions={setSelectedProjectForActions}
                onPressCreateNew={() => setCreateModalVisible(true)}
                onPressViewAll={() => setShowAllProjects(true)}
              />

              {/* 4. Stitch Starter Templates (Filter Chips + 2-Column Photo Cards) */}
              <HomeTemplatesStrip
                onPressSeeAll={() => setActiveTab('templates')}
                onUseTemplate={handleUseTemplate}
              />
            </ScrollView>
          ) : null}

          {activeTab === 'home' && showAllProjects ? (
            <View style={styles.allProjectsWrap}>
              <Pressable
                testID="back-to-project-home"
                accessibilityRole="button"
                onPress={() => setShowAllProjects(false)}
                style={styles.backToHomeBar}>
                <AppIcon
                  name="chevronLeft"
                  size={18}
                  color={colors.primary}
                />
                <Text style={styles.backToHomeText}>Project Home</Text>
              </Pressable>
              <MyProjectsView
                projects={projects}
                onCreateNewProject={() => setCreateModalVisible(true)}
                onOpenProject={handleOpenProject}
                onOpenProjectActions={setSelectedProjectForActions}
              />
            </View>
          ) : null}

          {activeTab === 'templates' ? (
            <TemplatesTabView onUseTemplate={handleUseTemplate} />
          ) : null}

          {activeTab === 'audio' ? (
            <AudioDiscoveryTabView onUseAudioTrack={handleUseAudioFromHome} />
          ) : null}

          {activeTab === 'profile' ? (
            <ProfileTabView
              projectCount={projects.length}
              draftCount={draftsCount}
              exportedCount={exportedCount}
              onReplayOnboarding={() => navigation.replace('Onboarding')}
            />
          ) : null}
        </View>

        {/* 5. Stitch Floating 4-Tab Bottom Navigation Dock */}
        <BottomTabBar activeTab={activeTab} onSelectTab={handleSelectTab} />
      </SafeAreaView>

      <CreateProjectModal
        visible={isCreateModalVisible}
        onClose={() => setCreateModalVisible(false)}
        onCreate={handleCreateProject}
      />

      <ProjectActionsModal
        project={selectedProjectForActions}
        onClose={() => setSelectedProjectForActions(null)}
        onRename={handleRequestRename}
        onDuplicate={handleDuplicate}
        onDelete={handleRequestDelete}
      />

      <RenameProjectModal
        visible={Boolean(projectBeingRenamed)}
        initialName={projectBeingRenamed?.name ?? ''}
        onClose={() => setProjectBeingRenamed(null)}
        onSave={handleSaveRename}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    flexGrow: 1,
  },
  allProjectsWrap: {
    flex: 1,
  },
  backToHomeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.sm,
    paddingBottom: 4,
    alignSelf: 'flex-start',
  },
  backToHomeText: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
    borderRadius: radii.sm,
  },
});
