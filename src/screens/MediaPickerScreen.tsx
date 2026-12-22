import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppIcon, GradientButton } from '../components';
import {
  AlbumGridTile,
  checkMediaPermissions,
  DeviceAlbum,
  DeviceMediaItem,
  launchSystemPhotoPicker,
  MediaGridTile,
  MediaPermissionState,
  MediaPickerHeader,
  MediaPickerTab,
  MediaSearchSortBar,
  MediaSortOption,
  MediaTabsBar,
  queryDeviceAlbums,
  queryDeviceMedia,
  requestMediaPermissions,
  SelectedMediaTray,
} from '../features/media';
import { useAppDispatch } from '../hooks';
import { RootStackScreenProps } from '../navigation/types';
import {
  appendMediaToProject,
  createProjectFromMedia,
  ImportedMediaPayload,
} from '../store/slices/projectsSlice';
import { colors, radii, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'MediaPicker'>;

const GRID_GAP = 6;

export function MediaPickerScreen({ navigation, route }: Props) {
  const { mode, projectId, initialTab } = route.params;
  const dispatch = useAppDispatch();
  const { width } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<MediaPickerTab>(
    initialTab ?? 'videos',
  );
  const [activeAlbum, setActiveAlbum] = useState<DeviceAlbum | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<MediaSortOption>('newest');
  const [permissionState, setPermissionState] =
    useState<MediaPermissionState>('checking');
  const [mediaItems, setMediaItems] = useState<DeviceMediaItem[]>([]);
  const [albums, setAlbums] = useState<DeviceAlbum[]>([]);
  const [selectedItems, setSelectedItems] = useState<DeviceMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const loadRequestIdRef = useRef(0);

  const numColumns = width >= 640 ? 4 : 3;
  const gridTileSize = useMemo(() => {
    const horizontalPadding = spacing.md * 2;
    const totalGaps = GRID_GAP * (numColumns - 1);
    return Math.floor((width - horizontalPadding - totalGaps) / numColumns);
  }, [numColumns, width]);

  const albumCardWidth = useMemo(() => {
    const horizontalPadding = spacing.md * 2;
    return Math.floor((width - horizontalPadding - spacing.sm) / 2);
  }, [width]);

  const selectionIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    selectedItems.forEach((item, index) => {
      map.set(item.id, index + 1);
    });
    return map;
  }, [selectedItems]);

  const loadContent = useCallback(async () => {
    if (permissionState !== 'granted') {
      return;
    }

    const requestId = loadRequestIdRef.current + 1;
    loadRequestIdRef.current = requestId;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      if (activeTab === 'albums' && !activeAlbum) {
        const fetchedAlbums = await queryDeviceAlbums();
        if (loadRequestIdRef.current !== requestId) {
          return;
        }
        const filteredAlbums = searchQuery.trim()
          ? fetchedAlbums.filter(album =>
              album.name
                .toLowerCase()
                .includes(searchQuery.trim().toLowerCase()),
            )
          : fetchedAlbums;
        setAlbums(filteredAlbums);
      } else {
        const mediaType = activeAlbum
          ? 'all'
          : activeTab === 'photos'
            ? 'photo'
            : 'video';
        const fetched = await queryDeviceMedia({
          mediaType,
          sortBy,
          albumId: activeAlbum?.id ?? null,
          searchQuery,
          limit: 250,
        });
        if (loadRequestIdRef.current !== requestId) {
          return;
        }
        setMediaItems(fetched);
      }
    } catch (err) {
      if (loadRequestIdRef.current !== requestId) {
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to load media from your device.',
      );
    } finally {
      if (loadRequestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, [activeAlbum, activeTab, permissionState, searchQuery, sortBy]);

  useEffect(() => {
    let active = true;
    checkMediaPermissions().then(status => {
      if (active) {
        setPermissionState(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const handleRequestPermission = async () => {
    const status = await requestMediaPermissions();
    setPermissionState(status);
  };

  const handleOpenSystemPicker = async () => {
    try {
      const picked = await launchSystemPhotoPicker(25);
      if (picked.length === 0) {
        return;
      }
      setSelectedItems(prev => {
        const existingIds = new Set(prev.map(item => item.id));
        const merged = [...prev];
        for (const item of picked) {
          if (!existingIds.has(item.id)) {
            merged.push(item);
          }
        }
        return merged;
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not open Android system media picker.',
      );
    }
  };

  const handleTabChange = (tab: MediaPickerTab) => {
    setActiveTab(tab);
    setActiveAlbum(null);
  };

  const handleToggleSelect = useCallback(
    (item: DeviceMediaItem, resolvedThumbUri: string | null) => {
      setSelectedItems(prev => {
        const exists = prev.some(selected => selected.id === item.id);
        if (exists) {
          return prev.filter(selected => selected.id !== item.id);
        }
        return [
          ...prev,
          {
            ...item,
            thumbnailUri: resolvedThumbUri ?? item.thumbnailUri ?? null,
          },
        ];
      });
    },
    [],
  );

  const handleRemoveSelected = useCallback((id: string) => {
    setSelectedItems(prev => prev.filter(item => item.id !== id));
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedItems([]);
  }, []);

  const handleProceedToEditor = useCallback(() => {
    if (selectedItems.length === 0) {
      return;
    }

    const payload: ImportedMediaPayload[] = selectedItems.map(item => ({
      uri: item.uri,
      displayName: item.displayName,
      mediaType: item.mediaType,
      durationMs: item.durationMs,
      width: item.width,
      height: item.height,
      thumbnailUri: item.thumbnailUri ?? null,
    }));

    if (mode === 'addMedia' && projectId) {
      dispatch(appendMediaToProject({ projectId, mediaItems: payload }));
      navigation.goBack();
      return;
    }

    const action = dispatch(createProjectFromMedia({ mediaItems: payload }));
    navigation.replace('Editor', { projectId: action.payload.id });
  }, [dispatch, mode, navigation, projectId, selectedItems]);

  const handleBackPress = () => {
    if (activeAlbum) {
      setActiveAlbum(null);
      return;
    }
    navigation.goBack();
  };

  const renderPermissionState = () => (
    <View style={styles.stateContainer} testID="media-permission-state">
      <View style={styles.stateCard}>
        <View style={styles.stateIconWrap}>
          <AppIcon name="film" size={26} color={colors.accent} />
        </View>
        <Text style={styles.stateTitle}>Access Device Media</Text>
        <Text style={styles.stateBody}>
          Clipora reads your videos and photos locally to build your timeline.
          Original files are never modified or uploaded.
        </Text>

        {permissionState === 'blocked' ? (
          <GradientButton
            label="Open App Settings"
            onPress={() => Linking.openSettings()}
            style={styles.statePrimaryBtn}
          />
        ) : (
          <GradientButton
            testID="grant-media-permission-button"
            label="Allow Media Access"
            onPress={handleRequestPermission}
            style={styles.statePrimaryBtn}
          />
        )}

        <AppButton
          testID="fallback-system-picker-button"
          label="Use Android Photo Picker"
          variant="secondary"
          onPress={handleOpenSystemPicker}
          style={styles.stateSecondaryBtn}
        />
      </View>
    </View>
  );

  const renderEmptyList = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Scanning device library...</Text>
        </View>
      );
    }

    if (errorMessage) {
      return (
        <View style={styles.stateContainer}>
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could Not Load Media</Text>
            <Text style={styles.stateBody}>{errorMessage}</Text>
            <AppButton label="Try Again" onPress={loadContent} />
          </View>
        </View>
      );
    }

    return (
      <View style={styles.stateContainer} testID="media-empty-state">
        <View style={styles.stateCard}>
          <View style={styles.stateIconWrap}>
            <AppIcon
              name={
                activeTab === 'albums'
                  ? 'folder'
                  : activeTab === 'photos'
                    ? 'image'
                    : 'film'
              }
              size={24}
              color={colors.accent}
            />
          </View>
          <Text style={styles.stateTitle}>
            {searchQuery.trim()
              ? 'No matching media'
              : activeTab === 'albums'
                ? 'No albums found'
                : activeTab === 'photos'
                  ? 'No photos found on device'
                  : 'No videos found on device'}
          </Text>
          <Text style={styles.stateBody}>
            {searchQuery.trim()
              ? 'Try clearing your search filter or switching tabs.'
              : 'You can also pick files directly from Android Photo Picker or storage.'}
          </Text>
          <AppButton
            label="Open Android Photo Picker"
            variant="secondary"
            onPress={handleOpenSystemPicker}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <MediaPickerHeader
          selectedCount={selectedItems.length}
          activeAlbumName={activeAlbum?.name ?? null}
          onPressBack={handleBackPress}
          onPressNext={handleProceedToEditor}
        />

        <MediaTabsBar activeTab={activeTab} onSelectTab={handleTabChange} />

        <MediaSearchSortBar
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          sortBy={sortBy}
          onChangeSort={setSortBy}
          onOpenSystemPicker={handleOpenSystemPicker}
        />

        {activeAlbum ? (
          <View style={styles.albumBreadcrumb}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setActiveAlbum(null)}
              style={styles.albumBackChip}>
              <AppIcon name="chevronLeft" size={14} color={colors.accent} />
              <Text style={styles.albumBackText}>All Albums</Text>
            </Pressable>
            <Text numberOfLines={1} style={styles.albumCurrentName}>
              {activeAlbum.name}
            </Text>
          </View>
        ) : null}

        <View style={styles.contentArea}>
          {permissionState === 'checking' ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={styles.loadingText}>Checking media permissions...</Text>
            </View>
          ) : permissionState !== 'granted' ? (
            renderPermissionState()
          ) : activeTab === 'albums' && !activeAlbum ? (
            <FlashList
              key="albums-grid-2"
              data={albums}
              keyExtractor={item => item.id}
              numColumns={2}
              contentContainerStyle={styles.gridContent}
              ListEmptyComponent={renderEmptyList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <View style={styles.albumCellWrap}>
                  <AlbumGridTile
                    album={item}
                    cardWidth={albumCardWidth}
                    onSelectAlbum={setActiveAlbum}
                  />
                </View>
              )}
            />
          ) : (
            <FlashList
              key={`media-grid-${numColumns}`}
              data={mediaItems}
              keyExtractor={item => item.id}
              numColumns={numColumns}
              extraData={selectionIndexMap}
              contentContainerStyle={styles.gridContent}
              ListEmptyComponent={renderEmptyList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <View style={styles.mediaCellWrap}>
                  <MediaGridTile
                    item={item}
                    tileSize={gridTileSize}
                    selectionNumber={selectionIndexMap.get(item.id) ?? null}
                    onToggleSelect={handleToggleSelect}
                  />
                </View>
              )}
            />
          )}
        </View>

        <SelectedMediaTray
          selectedItems={selectedItems}
          onRemoveItem={handleRemoveSelected}
          onClearAll={handleClearAll}
          onPressNext={handleProceedToEditor}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cliporaBg,
  },
  safeArea: {
    flex: 1,
  },
  albumBreadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  albumBackChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  albumBackText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent,
  },
  albumCurrentName: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    flex: 1,
  },
  contentArea: {
    flex: 1,
  },
  mediaCellWrap: {
    padding: 3,
  },
  albumCellWrap: {
    padding: 5,
  },
  gridContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    flexGrow: 1,
  },
  mediaRow: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  albumRow: {
    gap: spacing.sm,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  loadingText: {
    ...typography.body,
    color: colors.cliporaTextMuted,
  },
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  stateCard: {
    backgroundColor: colors.cliporaSurface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cliporaGlassBorder,
    padding: spacing.xl,
    alignItems: 'center',
  },
  stateIconWrap: {
    width: 54,
    height: 54,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  stateTitle: {
    ...typography.heading,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  stateBody: {
    ...typography.body,
    color: colors.cliporaTextMuted,
    textAlign: 'center',
    marginBottom: spacing.lg,
    maxWidth: 300,
  },
  statePrimaryBtn: {
    width: '100%',
    marginBottom: spacing.sm,
  },
  stateSecondaryBtn: {
    width: '100%',
  },
});
