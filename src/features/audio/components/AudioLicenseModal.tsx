import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, StudioGradient } from '../../../components';
import { colors, radii, spacing, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';
import { AudioCatalogTrack } from '../data/audioCatalog';

interface AudioLicenseModalProps {
  track: AudioCatalogTrack | null;
  onClose: () => void;
}

export function AudioLicenseModal({ track, onClose }: AudioLicenseModalProps) {
  if (!track) {
    return null;
  }

  const { license } = track;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID="audio-license-modal">
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <StudioGradient preset="surfacePanel" direction="vertical" />

          <View style={styles.header}>
            <View style={styles.artBadge}>
              <StudioGradient
                colors={track.artworkColors}
                direction="diagonal"
              />
              <AppIcon name={track.artworkIcon} size={18} color="#FFFFFF" />
            </View>
            <View style={styles.headerText}>
              <Text numberOfLines={1} style={styles.title}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.artist}>
                {track.artist} · {license.provider}
              </Text>
            </View>
            <Pressable
              testID="audio-license-close"
              accessibilityRole="button"
              accessibilityLabel="Close license details"
              onPress={() => {
                triggerHapticSelection();
                onClose();
              }}
              style={styles.closeBtn}>
              <AppIcon name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.badgeRow}>
            <View style={styles.licensePill}>
              <StudioGradient preset="accentSoft" direction="horizontal" />
              <AppIcon name="check" size={12} color={colors.accent} />
              <Text style={styles.licensePillText}>{license.type}</Text>
            </View>
            {license.commercialUse ? (
              <View style={styles.okPill}>
                <AppIcon name="check" size={11} color={colors.success} />
                <Text style={styles.okPillText}>Commercial OK</Text>
              </View>
            ) : null}
            <View style={styles.neutralPill}>
              <Text style={styles.neutralPillText}>
                {license.attributionRequired
                  ? 'Attribution Required'
                  : 'No Attribution Required'}
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Permitted Usage</Text>
            <Text style={styles.sectionBody}>{license.usageSummary}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Restrictions</Text>
            <Text style={styles.sectionBody}>{license.restrictions}</Text>
          </View>

          <View style={styles.creditBox}>
            <Text style={styles.sectionLabel}>Credit / Attribution Line</Text>
            <Text style={styles.creditText}>{license.attributionText}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerHapticSelection();
              onClose();
            }}
            style={styles.doneBtn}>
            <StudioGradient preset="accent" direction="diagonal" />
            <Text style={styles.doneBtnText}>Got It</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radii.lg,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  artBadge: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...typography.subheading,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  artist: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.elevatedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  licensePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    overflow: 'hidden',
  },
  licensePillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
  },
  okPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  okPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.success,
  },
  neutralPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.elevatedSurface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  neutralPillText: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  section: {
    gap: 3,
  },
  sectionLabel: {
    ...typography.overline,
    fontSize: 10,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  sectionBody: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
  },
  creditBox: {
    padding: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  creditText: {
    ...typography.mono,
    fontSize: 11,
    lineHeight: 16,
    color: colors.textPrimary,
  },
  doneBtn: {
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  doneBtnText: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textOnAccent,
  },
});
