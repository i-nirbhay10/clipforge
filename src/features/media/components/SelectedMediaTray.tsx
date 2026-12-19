import React from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppIcon, GradientButton } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { formatDuration } from '../../../utils';
import { DEFAULT_PHOTO_DURATION_MS, DeviceMediaItem } from '../types';

interface SelectedMediaTrayProps {
  selectedItems: DeviceMediaItem[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onPressNext: () => void;
}

export function SelectedMediaTray({
  selectedItems,
  onRemoveItem,
  onClearAll,
  onPressNext,
}: SelectedMediaTrayProps) {
  const totalCount = selectedItems.length;
  const totalDurationMs = selectedItems.reduce(
    (sum, item) =>
      sum +
      (item.mediaType === 'photo'
        ? DEFAULT_PHOTO_DURATION_MS
        : Math.max(0, item.durationMs)),
    0,
  );

  return (
    <View style={styles.tray} testID="selected-media-tray">
      <View style={styles.summaryRow}>
        <View style={styles.countGroup}>
          <View style={styles.countPill}>
            <Text testID="selected-media-count" style={styles.countPillText}>
              {totalCount}
            </Text>
          </View>
          <Text style={styles.summaryLabel}>
            {totalCount === 1 ? '1 item selected' : `${totalCount} items selected`}
          </Text>
          {totalCount > 0 ? (
            <Text style={styles.durationSummary}>
              · {formatDuration(totalDurationMs)}
            </Text>
          ) : null}
        </View>

        {totalCount > 0 ? (
          <Pressable
            testID="clear-selected-media"
            accessibilityRole="button"
            hitSlop={10}
            onPress={onClearAll}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {totalCount > 0 ? (
        <FlatList
          data={selectedItems}
          keyExtractor={item => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stripContent}
          renderItem={({ item, index }) => {
            const thumb =
              item.thumbnailUri ?? (item.mediaType === 'photo' ? item.uri : null);
            return (
              <View style={styles.previewItem}>
                <View style={styles.previewThumbBox}>
                  {thumb ? (
                    <Image
                      source={{ uri: thumb }}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.previewFallback}>
                      <AppIcon
                        name={item.mediaType === 'video' ? 'film' : 'image'}
                        size={18}
                        color={colors.accent}
                      />
                    </View>
                  )}

                  <View style={styles.orderBadge}>
                    <Text style={styles.orderText}>{index + 1}</Text>
                  </View>

                  {item.mediaType === 'video' ? (
                    <View style={styles.miniDuration}>
                      <Text style={styles.miniDurationText}>
                        {formatDuration(item.durationMs)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Pressable
                  testID={`remove-selected-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.displayName}`}
                  hitSlop={10}
                  onPress={() => onRemoveItem(item.id)}
                  style={styles.removeBtn}>
                  <AppIcon name="close" size={12} color="#FFFFFF" />
                </Pressable>
              </View>
            );
          }}
        />
      ) : (
        <Text style={styles.emptyPrompt}>
          Tap videos or photos above to build your timeline sequence.
        </Text>
      )}

      {totalCount > 0 ? (
        <GradientButton
          testID="media-picker-next-bottom"
          label={`Next · Open Editor (${totalCount})`}
          onPress={onPressNext}
          style={styles.ctaButton}
        />
      ) : (
        <View style={styles.disabledCta}>
          <Text style={styles.disabledCtaText}>Select media to continue</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    backgroundColor: colors.cardBackground,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.compact,
    paddingBottom: spacing.sm,
    ...shadows.elevated,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  countGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    ...typography.mono,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  summaryLabel: {
    ...typography.bodyMedium,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  durationSummary: {
    ...typography.mono,
    fontSize: 11,
    color: colors.accent,
  },
  clearText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.accent,
  },
  stripContent: {
    gap: 8,
    paddingTop: 4,
    paddingBottom: 8,
  },
  previewItem: {
    position: 'relative',
    paddingTop: 4,
    paddingRight: 4,
  },
  previewThumbBox: {
    width: 54,
    height: 54,
    borderRadius: radii.xs,
    overflow: 'hidden',
    backgroundColor: colors.cardBackground,
    borderWidth: 1.5,
    borderColor: colors.accent,
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBadge: {
    position: 'absolute',
    top: 3,
    left: 3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
  miniDuration: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    backgroundColor: 'rgba(25, 28, 27, 0.85)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  miniDurationText: {
    ...typography.mono,
    fontSize: 9,
    color: '#FFFFFF',
  },
  removeBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#191C1B',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrompt: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  ctaButton: {
    height: 40,
  },
  disabledCta: {
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledCtaText: {
    ...typography.bodyMedium,
    fontSize: 12,
    color: colors.textMuted,
  },
});
