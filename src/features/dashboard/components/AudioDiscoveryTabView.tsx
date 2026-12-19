import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import {
  AudioCatalogTrack,
  AudioLibraryBrowser,
  AudioLicenseModal,
  AudioSortOption,
  getFeaturedTrendingTracks,
  MusicCategory,
  pauseAudioTrackPreview,
  queryCatalogTracks,
  resolvePlayableCatalogTrackUri,
  startAudioTrackPreview,
  stopAudioTrackPreview,
} from '../../audio';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';

interface AudioDiscoveryTabViewProps {
  onUseAudioTrack: (track: AudioCatalogTrack) => void;
}

const SORT_ORDER: readonly AudioSortOption[] = ['popular', 'newest', 'duration'];

export function AudioDiscoveryTabView({
  onUseAudioTrack,
}: AudioDiscoveryTabViewProps) {
  const [mode, setMode] = useState<'music' | 'sfx'>('music');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<MusicCategory>('All');
  const [sortBy, setSortBy] = useState<AudioSortOption>('popular');
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [licenseTrack, setLicenseTrack] = useState<AudioCatalogTrack | null>(
    null,
  );

  const featuredTracks = useMemo(() => getFeaturedTrendingTracks(), []);
  const tracks = useMemo(
    () =>
      queryCatalogTracks({
        mode,
        category: selectedCategory,
        searchQuery,
        sortBy,
      }),
    [mode, searchQuery, selectedCategory, sortBy],
  );

  useEffect(() => {
    return () => {
      stopAudioTrackPreview();
    };
  }, []);

  const handleTogglePreview = async (track: AudioCatalogTrack) => {
    if (previewTrackId === track.id && isPreviewPlaying) {
      pauseAudioTrackPreview();
      setIsPreviewPlaying(false);
      return;
    }
    setPreviewTrackId(track.id);
    const uri = await resolvePlayableCatalogTrackUri(track);
    if (uri) {
      const started = await startAudioTrackPreview({
        uri,
        startMs: track.hookStartMs,
        endMs: track.durationMs,
      });
      setIsPreviewPlaying(started);
    }
  };

  return (
    <View style={styles.container} testID="audio-discovery-tab-view">
      <View style={styles.header}>
        <View style={styles.titleCol}>
          <Text style={styles.title}>Trending Audio</Text>
          <Text style={styles.subtitle}>
            Preview CC0 licensed music &amp; SFX for your next cut
          </Text>
        </View>

        <View style={styles.modePills}>
          <Pressable
            onPress={() => {
              triggerHapticSelection();
              setMode('music');
            }}
            style={[styles.modePill, mode === 'music' && styles.modePillActive]}>
            <AppIcon
              name="audio"
              size={13}
              color={
                mode === 'music'
                  ? colors.onSecondaryContainer
                  : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.modePillText,
                mode === 'music' && styles.modePillTextActive,
              ]}>
              Music
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerHapticSelection();
              setMode('sfx');
            }}
            style={[styles.modePill, mode === 'sfx' && styles.modePillActive]}>
            <AppIcon
              name="sparkles"
              size={13}
              color={
                mode === 'sfx'
                  ? colors.onSecondaryContainer
                  : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.modePillText,
                mode === 'sfx' && styles.modePillTextActive,
              ]}>
              SFX
            </Text>
          </Pressable>
        </View>
      </View>

      <AudioLibraryBrowser
        mode={mode}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        sortBy={sortBy}
        featuredTracks={featuredTracks}
        tracks={tracks}
        previewTrackId={previewTrackId}
        isPreviewPlaying={isPreviewPlaying}
        onChangeSearch={setSearchQuery}
        onSelectCategory={setSelectedCategory}
        onCycleSort={() =>
          setSortBy(
            prev =>
              SORT_ORDER[(SORT_ORDER.indexOf(prev) + 1) % SORT_ORDER.length] ??
              'popular',
          )
        }
        onPreviewTrack={track => {
          handleTogglePreview(track).catch(() => {});
        }}
        onSelectPortion={track => {
          stopAudioTrackPreview();
          setIsPreviewPlaying(false);
          onUseAudioTrack(track);
        }}
        onUseTrack={track => {
          stopAudioTrackPreview();
          setIsPreviewPlaying(false);
          onUseAudioTrack(track);
        }}
        onShowLicense={setLicenseTrack}
      />

      <AudioLicenseModal
        track={licenseTrack}
        onClose={() => setLicenseTrack(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: 4,
    gap: 8,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    ...typography.display,
    fontSize: 22,
    lineHeight: 28,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  modePills: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  modePillActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.secondaryContainer,
  },
  modePillText: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  modePillTextActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
});
