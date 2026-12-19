import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { useMediaThumbnail } from '../hooks/useMediaThumbnail';
import { DeviceAlbum } from '../types';

interface AlbumGridTileProps {
  album: DeviceAlbum;
  cardWidth: number;
  onSelectAlbum: (album: DeviceAlbum) => void;
}

export function AlbumGridTile({
  album,
  cardWidth,
  onSelectAlbum,
}: AlbumGridTileProps) {
  const coverThumb = useMediaThumbnail(album.coverUri, album.coverMediaType);

  return (
    <Pressable
      testID={`album-tile-${album.id}`}
      accessibilityRole="button"
      onPress={() => onSelectAlbum(album)}
      style={({ pressed }) => [
        styles.card,
        { width: cardWidth },
        pressed && styles.cardPressed,
      ]}>
      <View style={styles.coverBox}>
        {coverThumb ? (
          <Image
            source={{ uri: coverThumb }}
            style={styles.coverImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.coverPlaceholder}>
            <AppIcon name="folder" size={26} color={colors.accent} />
          </View>
        )}
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{album.count}</Text>
        </View>
      </View>

      <View style={styles.info}>
        <Text numberOfLines={1} style={styles.name}>
          {album.name}
        </Text>
        <Text numberOfLines={1} style={styles.breakdown}>
          {album.videoCount} {album.videoCount === 1 ? 'video' : 'videos'} ·{' '}
          {album.photoCount} {album.photoCount === 1 ? 'photo' : 'photos'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  cardPressed: {
    borderColor: colors.accent,
    backgroundColor: colors.elevatedSurface,
  },
  coverBox: {
    height: 118,
    backgroundColor: colors.secondaryBackground,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    backgroundColor: colors.scrimDark,
    borderRadius: radii.xs,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countText: {
    ...typography.mono,
    fontSize: 11,
    color: '#FFFFFF',
  },
  info: {
    padding: spacing.sm,
  },
  name: {
    ...typography.subheading,
    fontSize: 14,
    color: colors.textPrimary,
  },
  breakdown: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
