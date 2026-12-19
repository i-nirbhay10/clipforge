import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { STITCH_IMAGES } from '../../../../assets/stitch';
import { AppIcon, StudioGradient } from '../../../../components';
import { colors, radii, typography } from '../../../../theme';
import { StickerCategory, StickerMotion } from '../../../../types';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../../utils';
import { panelStyles } from './panelStyles';
import { SvgStickerGraphic } from './VisualThumbnails';

export interface AddStickerPayload {
  label: string;
  category: StickerCategory;
  motion: StickerMotion;
  backgroundColor?: string;
}

interface StickersPanelProps {
  onAddSticker: (payload: AddStickerPayload) => void;
  onImportCustomOverlay: () => void;
}

const EMOJI_ITEMS = [
  '✨',
  '🔥',
  '🎬',
  '☕',
  '🌿',
  '⚡',
  '💫',
  '🎵',
  '❤️',
  '👏',
  '🌅',
  '📍',
];

const ANIMATED_BADGES: ReadonlyArray<{
  label: string;
  shortLabel: string;
  svgKind: 'rec' | 'hdr' | 'star' | 'live' | 'bolt' | 'spin';
  motion: StickerMotion;
  bg: string;
}> = [
  {
    label: 'REC ●',
    shortLabel: 'REC',
    svgKind: 'rec',
    motion: 'pulse',
    bg: '#BA1A1A',
  },
  {
    label: '4K HDR',
    shortLabel: '4K HDR',
    svgKind: 'hdr',
    motion: 'float',
    bg: '#005C55',
  },
  {
    label: 'NEW ★',
    shortLabel: 'STAR',
    svgKind: 'star',
    motion: 'bounce',
    bg: '#D97706',
  },
  {
    label: 'LIVE',
    shortLabel: 'LIVE',
    svgKind: 'live',
    motion: 'pulse',
    bg: '#0F766E',
  },
  {
    label: 'PRO CUT',
    shortLabel: 'BOLT',
    svgKind: 'bolt',
    motion: 'float',
    bg: '#191C1B',
  },
  {
    label: 'SPIN ✦',
    shortLabel: 'SPIN',
    svgKind: 'spin',
    motion: 'spin',
    bg: '#466460',
  },
];

const GIF_STAMPS: ReadonlyArray<{
  label: string;
  subtitle: string;
  svgKind: 'rec' | 'hdr' | 'star' | 'live' | 'bolt' | 'spin';
  motion: StickerMotion;
  bg: string;
  pair: [string, string];
}> = [
  {
    label: 'SUBSCRIBE ▶',
    subtitle: 'Bounce',
    svgKind: 'rec',
    motion: 'bounce',
    bg: '#BA1A1A',
    pair: ['#BA1A1A', '#7F1D1D'],
  },
  {
    label: 'SWIPE UP ↑',
    subtitle: 'Float',
    svgKind: 'hdr',
    motion: 'float',
    bg: '#005C55',
    pair: ['#005C55', '#173532'],
  },
  {
    label: 'SOUND ON 🔊',
    subtitle: 'Pulse',
    svgKind: 'live',
    motion: 'pulse',
    bg: '#D97706',
    pair: ['#D97706', '#7D4200'],
  },
  {
    label: 'VLOG DAY ☀',
    subtitle: 'Float',
    svgKind: 'star',
    motion: 'float',
    bg: '#0F766E',
    pair: ['#0F766E', '#005C55'],
  },
  {
    label: 'LINK IN BIO',
    subtitle: 'Bounce',
    svgKind: 'bolt',
    motion: 'bounce',
    bg: '#191C1B',
    pair: ['#272B29', '#111413'],
  },
];

export const StickersPanel = React.memo(function StickersPanelImpl({
  onAddSticker,
  onImportCustomOverlay,
}: StickersPanelProps) {
  const [tab, setTab] = useState<StickerCategory>('emoji');

  return (
    <View style={panelStyles.stack}>
      <View style={panelStyles.subTabRow}>
        {(
          [
            { id: 'emoji', label: 'Emoji', icon: 'sticker' },
            { id: 'animated', label: 'Vector', icon: 'sparkles' },
            { id: 'gif', label: 'GIFs', icon: 'film' },
            { id: 'custom', label: 'Photo', icon: 'image' },
          ] as const
        ).map(item => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              testID={`sticker-tab-${item.id}`}
              onPress={() => {
                triggerHapticSelection();
                setTab(item.id);
              }}
              style={[
                panelStyles.subTabBtn,
                active && panelStyles.subTabBtnActive,
              ]}>
              <AppIcon
                name={item.icon}
                size={12}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  panelStyles.subTabText,
                  active && panelStyles.subTabTextActive,
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'emoji' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={panelStyles.horizontalRow}>
          {EMOJI_ITEMS.map((emoji, idx) => (
            <Pressable
              key={`${emoji}-${idx}`}
              testID={`sticker-emoji-${idx}`}
              onPress={() => {
                triggerHapticImpact();
                onAddSticker({
                  label: emoji,
                  category: 'emoji',
                  motion: 'bounce',
                  backgroundColor: 'transparent',
                });
              }}
              style={styles.emojiTile}>
              <Text style={styles.emojiText}>{emoji}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {tab === 'animated' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={panelStyles.horizontalRow}>
          {ANIMATED_BADGES.map(badge => (
            <Pressable
              key={badge.label}
              testID={`sticker-animated-${badge.label}`}
              onPress={() => {
                triggerHapticImpact();
                onAddSticker({
                  label: badge.label,
                  category: 'animated',
                  motion: badge.motion,
                  backgroundColor: badge.bg,
                });
              }}
              style={styles.vectorCard}>
              <View style={styles.vectorStage}>
                <SvgStickerGraphic
                  kind={badge.svgKind}
                  motion={badge.motion}
                />
              </View>
              <Text style={styles.vectorLabel}>{badge.shortLabel}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {tab === 'gif' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={panelStyles.horizontalRow}>
          {GIF_STAMPS.map(gif => (
            <Pressable
              key={gif.label}
              testID={`sticker-gif-${gif.label}`}
              onPress={() => {
                triggerHapticImpact();
                onAddSticker({
                  label: gif.label,
                  category: 'gif',
                  motion: gif.motion,
                  backgroundColor: gif.bg,
                });
              }}
              style={styles.gifOuter}>
              <View style={styles.gifCard}>
                <StudioGradient colors={gif.pair} direction="diagonal" />
                <View style={styles.gifTopRow}>
                  <View style={styles.gifPill}>
                    <Text style={styles.gifPillText}>GIF</Text>
                  </View>
                  <SvgStickerGraphic kind={gif.svgKind} motion={gif.motion} />
                </View>
                <Text numberOfLines={1} style={styles.gifTitle}>
                  {gif.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {tab === 'custom' ? (
        <View style={panelStyles.sectionCard}>
          <View style={styles.customRow}>
            <View style={styles.customPreviewBox}>
              <Image
                source={STITCH_IMAGES.projectDesk}
                style={styles.customPreviewImg}
                resizeMode="cover"
              />
              <View style={styles.customOverlayBadge}>
                <AppIcon name="image" size={12} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.customCopyCol}>
              <Text style={panelStyles.sectionTitle}>
                Image &amp; Logo Overlay
              </Text>
              <Text style={panelStyles.helperText}>
                Layer PNGs, logos, or photos from your gallery onto the video.
              </Text>
            </View>
          </View>
          <Pressable
            testID="sticker-import-custom"
            onPress={() => {
              triggerHapticImpact();
              onImportCustomOverlay();
            }}
            style={[panelStyles.actionChip, panelStyles.actionChipPrimary]}>
            <AppIcon name="plus" size={14} color={colors.onPrimary} />
            <Text style={panelStyles.actionChipTextOnPrimary}>
              Import Image Overlay
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  emojiTile: {
    width: 50,
    height: 50,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: 24,
  },
  vectorCard: {
    width: 72,
    padding: 5,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    gap: 4,
  },
  vectorStage: {
    width: 56,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vectorLabel: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  gifOuter: {
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  gifCard: {
    width: 112,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: radii.md,
    gap: 4,
  },
  gifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gifPill: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  gifPillText: {
    ...typography.mono,
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  gifTitle: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  customPreviewBox: {
    width: 56,
    height: 46,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: '#191C1B',
  },
  customPreviewImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  customOverlayBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 20,
    height: 20,
    borderRadius: 4,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customCopyCol: {
    flex: 1,
    gap: 2,
  },
});
