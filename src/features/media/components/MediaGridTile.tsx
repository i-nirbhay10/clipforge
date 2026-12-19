import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../components';
import { colors, radii, typography } from '../../../theme';
import { formatDuration } from '../../../utils';
import { useMediaThumbnail } from '../hooks/useMediaThumbnail';
import { DeviceMediaItem } from '../types';

interface MediaGridTileProps {
  item: DeviceMediaItem;
  tileSize: number;
  selectionNumber: number | null;
  onToggleSelect: (item: DeviceMediaItem, resolvedThumbUri: string | null) => void;
}

function getResolutionTag(width: number, height: number): string | null {
  const shortSide = Math.min(width, height);
  if (shortSide >= 2160) {
    return '4K';
  }
  if (shortSide >= 1080) {
    return '1080p';
  }
  if (shortSide >= 720) {
    return '720p';
  }
  return null;
}

function MediaGridTileBase({
  item,
  tileSize,
  selectionNumber,
  onToggleSelect,
}: MediaGridTileProps) {
  const thumbUri = useMediaThumbnail(
    item.uri,
    item.mediaType,
    item.thumbnailUri,
  );
  const isSelected = selectionNumber !== null;
  const resolutionTag = getResolutionTag(item.width, item.height);

  return (
    <Pressable
      testID={`media-tile-${item.id}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected }}
      accessibilityLabel={`${item.displayName}${isSelected ? `, selected number ${selectionNumber}` : ''}`}
      onPress={() => onToggleSelect(item, thumbUri)}
      style={({ pressed }) => [
        styles.tile,
        { width: tileSize, height: tileSize },
        isSelected && styles.tileSelected,
        pressed && styles.tilePressed,
      ]}>
      {thumbUri ? (
        <Image
          source={{ uri: thumbUri }}
          style={styles.image}
          resizeMode="cover"
        />
      ) : (
        <View style={styles.placeholder}>
          <AppIcon
            name={item.mediaType === 'video' ? 'film' : 'image'}
            size={24}
            color={colors.cliporaTextMuted}
          />
        </View>
      )}

      {isSelected ? (
        <View style={[StyleSheet.absoluteFill, styles.selectedOverlay]} />
      ) : null}

      {/* Top-left resolution tag when available */}
      {resolutionTag ? (
        <View style={styles.resolutionPill}>
          <Text style={styles.resolutionText}>{resolutionTag}</Text>
        </View>
      ) : null}

      {/* Top-right selection number indicator (large clear visual & touch area) */}
      <View
        testID={`media-badge-${item.id}`}
        style={[
          styles.selectionBadge,
          isSelected
            ? styles.selectionBadgeActive
            : styles.selectionBadgeInactive,
        ]}>
        {isSelected ? (
          <Text style={styles.selectionNumberText}>{selectionNumber}</Text>
        ) : null}
      </View>

      {/* Bottom duration overlay on videos, clean photo pill on images */}
      <View style={styles.bottomBar}>
        {item.mediaType === 'video' ? (
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>
              {formatDuration(item.durationMs)}
            </Text>
          </View>
        ) : (
          <View style={styles.photoBadge}>
            <Text style={styles.photoText}>IMG</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export const MediaGridTile = React.memo(MediaGridTileBase);

const styles = StyleSheet.create({
  tile: {
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileSelected: {
    borderColor: colors.accent,
  },
  tilePressed: {
    opacity: 0.86,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondaryBackground,
  },
  selectedOverlay: {
    backgroundColor: colors.accentSoft,
  },
  resolutionPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: colors.scrimDark,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  resolutionText: {
    ...typography.mono,
    fontSize: 9,
    color: '#FFFFFF',
  },
  selectionBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionBadgeInactive: {
    backgroundColor: 'rgba(20, 21, 23, 0.56)',
    borderWidth: 1.8,
    borderColor: 'rgba(255, 255, 255, 0.78)',
  },
  selectionBadgeActive: {
    backgroundColor: colors.primary,
    borderWidth: 1.8,
    borderColor: '#FFFFFF',
  },
  selectionNumberText: {
    ...typography.mono,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  bottomBar: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  durationBadge: {
    backgroundColor: colors.scrimDark,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  durationText: {
    ...typography.mono,
    fontSize: 11,
    color: '#FFFFFF',
  },
  photoBadge: {
    backgroundColor: colors.scrimDark,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  photoText: {
    ...typography.overline,
    fontSize: 9,
    color: '#FFFFFF',
  },
});
