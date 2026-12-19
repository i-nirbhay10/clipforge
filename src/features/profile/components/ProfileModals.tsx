import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton, AppIcon, GradientButton } from '../../../components';
import {
  AVATAR_ACCENTS,
  ExportHistoryEntry,
  UserProfile,
} from '../../../store/slices/settingsSlice';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatLastModified } from '../../../utils';
import { formatFileSize } from '../../export';

interface EditProfileModalProps {
  visible: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (patch: Partial<UserProfile>) => void;
}

export function EditProfileModal({
  visible,
  profile,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const [username, setUsername] = useState(profile.username);
  const [email, setEmail] = useState(profile.email);
  const [avatarAccent, setAvatarAccent] = useState(profile.avatarAccent);

  useEffect(() => {
    if (visible) {
      setUsername(profile.username);
      setEmail(profile.email);
      setAvatarAccent(profile.avatarAccent);
    }
  }, [profile, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Edit Profile</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size={16} color={colors.cliporaTextMuted} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Username</Text>
          <TextInput
            testID="edit-profile-username-input"
            value={username}
            onChangeText={setUsername}
            placeholder="Your name"
            placeholderTextColor={colors.textMuted}
            maxLength={40}
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
            testID="edit-profile-email-input"
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={64}
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Avatar Accent</Text>
          <View style={styles.swatchRow}>
            {AVATAR_ACCENTS.map(hex => (
              <Pressable
                key={hex}
                onPress={() => setAvatarAccent(hex)}
                style={[
                  styles.swatch,
                  { backgroundColor: hex },
                  avatarAccent === hex && styles.swatchActive,
                ]}
              />
            ))}
          </View>

          <View style={styles.btnRow}>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={onClose}
              style={styles.flexBtn}
            />
            <AppButton
              testID="save-profile-button"
              label="Save"
              onPress={() => {
                onSave({ username, email, avatarAccent });
                onClose();
              }}
              style={styles.flexBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface OptionPickerModalProps<T extends string | number> {
  visible: boolean;
  title: string;
  options: readonly { value: T; label: string; subtitle?: string }[];
  selectedValue: T;
  onClose: () => void;
  onSelect: (value: T) => void;
}

export function OptionPickerModal<T extends string | number>({
  visible,
  title,
  options,
  selectedValue,
  onClose,
  onSelect,
}: OptionPickerModalProps<T>) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size={16} color={colors.cliporaTextMuted} />
            </Pressable>
          </View>
          <View style={styles.optionList}>
            {options.map(option => {
              const selected = option.value === selectedValue;
              return (
                <Pressable
                  key={String(option.value)}
                  testID={`picker-option-${String(option.value)}`}
                  onPress={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                  style={[
                    styles.optionRow,
                    selected && styles.optionRowSelected,
                  ]}>
                  <View>
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}>
                      {option.label}
                    </Text>
                    {option.subtitle ? (
                      <Text style={styles.optionSub}>{option.subtitle}</Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <AppIcon name="check" size={16} color={colors.accent} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface FeedbackModalProps {
  visible: boolean;
  onClose: () => void;
}

export function FeedbackModal({ visible, onClose }: FeedbackModalProps) {
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (visible) {
      setMessage('');
      setSubmitted(false);
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Send Feedback</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size={16} color={colors.cliporaTextMuted} />
            </Pressable>
          </View>

          {submitted ? (
            <View style={styles.feedbackDone}>
              <Text style={styles.infoBody}>
                Feedback saved locally. Clipora is offline-first and never sends
                data without your consent.
              </Text>
              <AppButton label="Done" onPress={onClose} />
            </View>
          ) : (
            <>
              <TextInput
                testID="feedback-input"
                value={message}
                onChangeText={setMessage}
                placeholder="Share a feature request or bug report..."
                placeholderTextColor={colors.textMuted}
                multiline
                style={styles.feedbackInput}
              />
              <GradientButton
                testID="submit-feedback-button"
                label="Submit Feedback"
                onPress={() => {
                  if (message.trim()) {
                    setSubmitted(true);
                  }
                }}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

interface InfoSheetModalProps {
  visible: boolean;
  title: string;
  body: string;
  historyItems?: readonly ExportHistoryEntry[];
  onClose: () => void;
}

export function InfoSheetModal({
  visible,
  title,
  body,
  historyItems,
  onClose,
}: InfoSheetModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size={16} color={colors.cliporaTextMuted} />
            </Pressable>
          </View>
          <Text style={styles.infoBody}>{body}</Text>

          {historyItems ? (
            <ScrollView style={styles.historyScroll}>
              {historyItems.length === 0 ? (
                <Text style={styles.emptyHistory}>
                  No videos exported in this session yet.
                </Text>
              ) : (
                historyItems.map(item => (
                  <View key={item.id} style={styles.historyRow}>
                    <View>
                      <Text style={styles.optionLabel}>{item.projectName}</Text>
                      <Text style={styles.optionSub}>
                        {item.resolution} · {item.frameRate} FPS ·{' '}
                        {formatLastModified(item.exportedAt)}
                      </Text>
                    </View>
                    <Text style={styles.historySize}>
                      {formatFileSize(item.fileSizeBytes, true)}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          ) : null}

          <AppButton label="Close" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayBackdrop,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.cliporaSurface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cliporaGlassBorder,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.heading,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.elevatedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: 4,
  },
  input: {
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    ...typography.body,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: colors.textPrimary,
    borderWidth: 3,
  },
  btnRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  optionList: {
    marginTop: spacing.xs,
    gap: 4,
  },
  optionRow: {
    minHeight: 48,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionRowSelected: {
    backgroundColor: colors.accentSoft,
  },
  optionLabel: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
  },
  optionLabelSelected: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  optionSub: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  infoBody: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  feedbackInput: {
    minHeight: 92,
    borderRadius: radii.md,
    backgroundColor: colors.secondaryBackground,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    color: colors.textPrimary,
    textAlignVertical: 'top',
    marginBottom: spacing.md,
    ...typography.body,
  },
  feedbackDone: {
    gap: spacing.sm,
  },
  historyScroll: {
    maxHeight: 200,
    marginBottom: spacing.md,
  },
  emptyHistory: {
    ...typography.caption,
    color: colors.textMuted,
    paddingVertical: spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  historySize: {
    ...typography.mono,
    fontSize: 11,
    color: colors.accent,
  },
});
