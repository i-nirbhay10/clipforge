import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton, AppIcon } from '../../../components';
import { useAppDispatch, useAppSelector } from '../../../hooks';
import {
  APP_LANGUAGES,
  AppLanguage,
  setAppLanguage,
  setAutoSaveEnabled,
  setAutoSaveIntervalSec,
  setDefaultExportResolution,
  setDefaultFrameRate,
  setThemeMode,
  updateUserProfile,
} from '../../../store/slices/settingsSlice';
import { colors, radii, spacing, typography } from '../../../theme';
import {
  EXPORT_FRAME_RATES,
  EXPORT_RESOLUTIONS,
  ExportFrameRate,
  ExportResolution,
} from '../../export';
import {
  EditProfileModal,
  FeedbackModal,
  InfoSheetModal,
  OptionPickerModal,
  SettingsRow,
  SettingsSection,
} from '../../profile';

interface ProfileTabViewProps {
  projectCount: number;
  draftCount: number;
  exportedCount?: number;
  onReplayOnboarding: () => void;
}

type ActiveModal =
  | 'editProfile'
  | 'resolution'
  | 'fps'
  | 'autoSaveInterval'
  | 'language'
  | 'feedback'
  | 'subscription'
  | 'cloud'
  | 'history'
  | 'help'
  | 'privacy'
  | 'terms'
  | 'about'
  | null;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'CR';
  }
  if (parts.length === 1) {
    return (parts[0] ?? 'CR').slice(0, 2).toUpperCase();
  }
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

const DEFAULT_PROFILE = {
  username: 'Clipforge Creator',
  email: 'creator@clipforge.studio',
  avatarAccent: colors.primary,
};

const DEFAULT_PREFERENCES = {
  themeMode: 'light' as const,
  defaultExportResolution: '1080p' as const,
  defaultFrameRate: 30 as const,
  autoSaveEnabled: true,
  autoSaveIntervalSec: 60 as const,
  language: 'English' as const,
};

const EMPTY_HISTORY: readonly never[] = [];

export function ProfileTabView({
  projectCount,
  draftCount,
  exportedCount = 0,
  onReplayOnboarding,
}: ProfileTabViewProps) {
  const dispatch = useAppDispatch();
  const profile = useAppSelector(
    state => state.settings?.profile ?? DEFAULT_PROFILE,
  );
  const preferences = useAppSelector(
    state => state.settings?.preferences ?? DEFAULT_PREFERENCES,
  );
  const downloadHistory = useAppSelector(
    state => state.settings?.downloadHistory ?? EMPTY_HISTORY,
  );

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const infoSheetConfig: Record<
    'subscription' | 'cloud' | 'history' | 'help' | 'privacy' | 'terms' | 'about',
    { title: string; body: string }
  > = {
    subscription: {
      title: 'Manage Subscription',
      body: 'Clipforge is designed as an offline-first studio with no mandatory subscription or login. All local timeline, trimming, audio, text, filter, transition, and hardware Media3 export features are unlocked on-device.',
    },
    cloud: {
      title: 'Cloud Storage',
      body: 'Clipforge operates 100% locally on your Android device. Projects, thumbnails, and exported videos remain in private app storage and Movies/Clipforge without mandatory cloud uploads.',
    },
    history: {
      title: 'Download History',
      body: 'Recent exports saved from this Clipforge session are listed below.',
    },
    help: {
      title: 'Help Center',
      body: '• All edits are non-destructive — original videos are never altered.\n• Tap any clip on V1 to split, trim, rotate, or apply filters.\n• Tap seam diamonds between adjacent clips to add transitions.\n• Use Export to render MP4 files with hardware Media3 Transformer.',
    },
    privacy: {
      title: 'Privacy Policy',
      body: 'Clipforge processes all videos, photos, audio recordings, and project metadata locally on your device. No media files, analytics, or personal data are transmitted to external servers.',
    },
    terms: {
      title: 'Terms & Conditions',
      body: 'You retain full ownership of all media imported into and exported from Clipforge. Ensure you have rights to any third-party audio or video assets used in your edits.',
    },
    about: {
      title: 'About Clipforge',
      body: 'Clipforge Editorial Studio v1.0.0\nOffline-First Mobile Video Editor\n\nEngine: React Native 0.89 · Jetpack Media3 1.5.1 · Reanimated 4 · Linear Gradient',
    },
  };

  const isInfoModal =
    activeModal === 'subscription' ||
    activeModal === 'cloud' ||
    activeModal === 'history' ||
    activeModal === 'help' ||
    activeModal === 'privacy' ||
    activeModal === 'terms' ||
    activeModal === 'about';

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      testID="profile-settings-screen">
      {/* 1. PROFILE SECTION */}
      <View style={styles.profileCard}>
        <View style={styles.profileTopRow}>
          <View
            style={[
              styles.avatarRing,
              { backgroundColor: profile.avatarAccent },
            ]}>
            <View style={styles.avatarInner}>
              <Text testID="profile-avatar-initials" style={styles.avatarInitials}>
                {getInitials(profile.username)}
              </Text>
            </View>
          </View>

          <View style={styles.profileCopy}>
            <Text testID="profile-username" style={styles.creatorName}>
              {profile.username}
            </Text>
            <Text testID="profile-email" style={styles.creatorEmail}>
              {profile.email}
            </Text>
          </View>

          <Pressable
            testID="edit-profile-button"
            accessibilityRole="button"
            onPress={() => setActiveModal('editProfile')}
            style={({ pressed }) => [
              styles.editBtn,
              pressed && styles.editBtnPressed,
            ]}>
            <AppIcon name="edit" size={14} color={colors.textOnAccent} />
            <Text style={styles.editBtnText}>Edit</Text>
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{projectCount}</Text>
            <Text style={styles.statLabel}>Projects</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{draftCount}</Text>
            <Text style={styles.statLabel}>Drafts</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{exportedCount}</Text>
            <Text style={styles.statLabel}>Exported</Text>
          </View>
        </View>
      </View>

      {/* 2. ACCOUNT SETTINGS */}
      <SettingsSection title="Account Settings">
        <SettingsRow
          testID="settings-manage-subscription"
          icon="sparkles"
          title="Manage Subscription"
          subtitle="Offline Studio · All local tools active"
          valueLabel="Local Pro"
          onPress={() => setActiveModal('subscription')}
        />
        <SettingsRow
          testID="settings-cloud-storage"
          icon="layers"
          title="Cloud Storage"
          subtitle="On-device private storage"
          valueLabel="Local Only"
          onPress={() => setActiveModal('cloud')}
        />
        <SettingsRow
          testID="settings-download-history"
          icon="export"
          title="Download History"
          subtitle="Exported MP4 renders"
          valueLabel={`${downloadHistory.length}`}
          onPress={() => setActiveModal('history')}
          isLast
        />
      </SettingsSection>

      {/* 3. PREFERENCES */}
      <SettingsSection title="Preferences">
        <SettingsRow
          testID="settings-theme-toggle"
          icon="sliders"
          title="Dark Theme"
          subtitle={
            preferences.themeMode === 'dark'
              ? 'Obsidian Dark Mode (Default)'
              : 'Light Preference Saved'
          }
          toggleValue={preferences.themeMode === 'dark'}
          onToggle={isDark => dispatch(setThemeMode(isDark ? 'dark' : 'light'))}
        />
        <SettingsRow
          testID="settings-default-resolution"
          icon="aspect"
          title="Default Export Resolution"
          valueLabel={preferences.defaultExportResolution}
          onPress={() => setActiveModal('resolution')}
        />
        <SettingsRow
          testID="settings-default-fps"
          icon="film"
          title="Default Frame Rate"
          valueLabel={`${preferences.defaultFrameRate} FPS`}
          onPress={() => setActiveModal('fps')}
        />
        <SettingsRow
          testID="settings-autosave-toggle"
          icon="clock"
          title="Auto-Save Projects"
          subtitle={
            preferences.autoSaveEnabled
              ? `Every ${preferences.autoSaveIntervalSec}s while editing`
              : 'Manual save only'
          }
          toggleValue={preferences.autoSaveEnabled}
          onToggle={enabled => dispatch(setAutoSaveEnabled(enabled))}
        />
        {preferences.autoSaveEnabled ? (
          <SettingsRow
            testID="settings-autosave-interval"
            icon="clock"
            title="Auto-Save Interval"
            valueLabel={`${preferences.autoSaveIntervalSec}s`}
            onPress={() => setActiveModal('autoSaveInterval')}
          />
        ) : null}
        <SettingsRow
          testID="settings-language"
          icon="text"
          title="Language"
          valueLabel={preferences.language}
          onPress={() => setActiveModal('language')}
          isLast
        />
      </SettingsSection>

      {/* 4. SUPPORT */}
      <SettingsSection title="Support">
        <SettingsRow
          testID="settings-help-center"
          icon="search"
          title="Help Center"
          subtitle="Editing guide & FAQs"
          onPress={() => setActiveModal('help')}
        />
        <SettingsRow
          testID="settings-send-feedback"
          icon="edit"
          title="Send Feedback"
          subtitle="Report bugs or suggest features"
          onPress={() => setActiveModal('feedback')}
        />
        <SettingsRow
          testID="settings-privacy-policy"
          icon="check"
          title="Privacy Policy"
          onPress={() => setActiveModal('privacy')}
        />
        <SettingsRow
          testID="settings-terms"
          icon="folder"
          title="Terms & Conditions"
          onPress={() => setActiveModal('terms')}
        />
        <SettingsRow
          testID="settings-about-app"
          icon="sparkles"
          title="About Clipora"
          valueLabel="v1.0.0"
          onPress={() => setActiveModal('about')}
          isLast
        />
      </SettingsSection>

      <AppButton
        testID="replay-onboarding-button"
        label="Replay Welcome & Onboarding"
        variant="secondary"
        onPress={onReplayOnboarding}
      />

      {/* Modals */}
      <EditProfileModal
        visible={activeModal === 'editProfile'}
        profile={profile}
        onClose={() => setActiveModal(null)}
        onSave={patch => dispatch(updateUserProfile(patch))}
      />

      <OptionPickerModal<ExportResolution>
        visible={activeModal === 'resolution'}
        title="Default Export Resolution"
        options={EXPORT_RESOLUTIONS.map(r => ({ value: r.id, label: r.label }))}
        selectedValue={preferences.defaultExportResolution}
        onClose={() => setActiveModal(null)}
        onSelect={res => dispatch(setDefaultExportResolution(res))}
      />

      <OptionPickerModal<ExportFrameRate>
        visible={activeModal === 'fps'}
        title="Default Frame Rate"
        options={EXPORT_FRAME_RATES.map(fps => ({
          value: fps,
          label: `${fps} FPS`,
        }))}
        selectedValue={preferences.defaultFrameRate}
        onClose={() => setActiveModal(null)}
        onSelect={fps => dispatch(setDefaultFrameRate(fps))}
      />

      <OptionPickerModal<30 | 60 | 120>
        visible={activeModal === 'autoSaveInterval'}
        title="Auto-Save Interval"
        options={[
          { value: 30, label: 'Every 30 seconds' },
          { value: 60, label: 'Every 60 seconds' },
          { value: 120, label: 'Every 2 minutes' },
        ]}
        selectedValue={preferences.autoSaveIntervalSec}
        onClose={() => setActiveModal(null)}
        onSelect={sec => dispatch(setAutoSaveIntervalSec(sec))}
      />

      <OptionPickerModal<AppLanguage>
        visible={activeModal === 'language'}
        title="Application Language"
        options={APP_LANGUAGES.map(lang => ({ value: lang, label: lang }))}
        selectedValue={preferences.language}
        onClose={() => setActiveModal(null)}
        onSelect={lang => dispatch(setAppLanguage(lang))}
      />

      <FeedbackModal
        visible={activeModal === 'feedback'}
        onClose={() => setActiveModal(null)}
      />

      {isInfoModal ? (
        <InfoSheetModal
          visible
          title={infoSheetConfig[activeModal].title}
          body={infoSheetConfig[activeModal].body}
          historyItems={
            activeModal === 'history' ? downloadHistory : undefined
          }
          onClose={() => setActiveModal(null)}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  profileCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    marginBottom: spacing.md,
    gap: 10,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    padding: 2,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 22,
    backgroundColor: colors.secondaryBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...typography.heading,
    fontSize: 15,
    color: colors.textPrimary,
  },
  profileCopy: {
    flex: 1,
  },
  creatorName: {
    ...typography.subheading,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  creatorEmail: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  editBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  editBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.secondaryBackground,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 8,
  },
  statBox: {
    alignItems: 'center',
  },
  statValue: {
    ...typography.heading,
    fontSize: 15,
    color: colors.accent,
  },
  statLabel: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.border,
  },
});
