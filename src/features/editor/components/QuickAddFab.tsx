import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, shadows, typography } from '../../../theme';
import {
  triggerHapticImpact,
  triggerHapticSelection,
} from '../../../utils';

interface QuickAddFabProps {
  visible?: boolean;
  onAddVideo: () => void;
  onAddAudio: () => void;
  onAddText: () => void;
  onAddSticker: () => void;
}

interface FabOption {
  id: string;
  label: string;
  icon: AppIconName;
  onPress: () => void;
}

/**
 * Unobtrusive Floating Quick-Add Action Button anchored to the preview stage corner.
 * Expands into one-tap Clip / Audio / Text / Sticker insertion pills with smooth motion.
 */
export const QuickAddFab = React.memo(function QuickAddFabImpl({
  visible = true,
  onAddVideo,
  onAddAudio,
  onAddText,
  onAddSticker,
}: QuickAddFabProps) {
  const [open, setOpen] = useState(false);
  const expandSV = useSharedValue(0);

  const toggle = useCallback(() => {
    triggerHapticImpact();
    setOpen(prev => {
      const next = !prev;
      expandSV.value = withTiming(next ? 1 : 0, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
      return next;
    });
  }, [expandSV]);

  const closeAndRun = useCallback(
    (fn: () => void) => {
      triggerHapticSelection();
      setOpen(false);
      expandSV.value = withTiming(0, { duration: 140 });
      fn();
    },
    [expandSV],
  );

  const iconRotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${expandSV.value * 45}deg` }],
  }));

  const menuAnimStyle = useAnimatedStyle(() => ({
    opacity: expandSV.value,
    transform: [{ translateY: (1 - expandSV.value) * 8 }],
  }));

  if (!visible) {
    return null;
  }

  const options: FabOption[] = [
    {
      id: 'clip',
      label: 'Clip',
      icon: 'film',
      onPress: () => closeAndRun(onAddVideo),
    },
    {
      id: 'audio',
      label: 'Audio',
      icon: 'audio',
      onPress: () => closeAndRun(onAddAudio),
    },
    {
      id: 'text',
      label: 'Text',
      icon: 'text',
      onPress: () => closeAndRun(onAddText),
    },
    {
      id: 'sticker',
      label: 'Sticker',
      icon: 'sticker',
      onPress: () => closeAndRun(onAddSticker),
    },
  ];

  return (
    <View style={styles.anchor} pointerEvents="box-none">
      {open ? (
        <Animated.View style={[styles.menuColumn, menuAnimStyle]}>
          {options.map(opt => (
            <Pressable
              key={opt.id}
              testID={`quick-fab-${opt.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Add ${opt.label}`}
              onPress={opt.onPress}
              style={({ pressed }) => [
                styles.optionPill,
                pressed && styles.pressed,
              ]}>
              <AppIcon name={opt.icon} size={13} color={colors.primary} />
              <Text style={styles.optionText}>{opt.label}</Text>
            </Pressable>
          ))}
        </Animated.View>
      ) : null}

      <Pressable
        testID="editor-quick-add-fab"
        accessibilityRole="button"
        accessibilityLabel={open ? 'Close quick add menu' : 'Quick add media or layer'}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={({ pressed }) => [
          styles.fabBtn,
          open && styles.fabBtnOpen,
          pressed && styles.pressed,
        ]}>
        <Animated.View style={iconRotateStyle}>
          <AppIcon name="plus" size={16} color={colors.onPrimary} />
        </Animated.View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    right: 10,
    bottom: 6,
    alignItems: 'flex-end',
    gap: 5,
    zIndex: 12,
  },
  menuColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadows.elevated,
  },
  optionText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  fabBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.elevated,
  },
  fabBtnOpen: {
    backgroundColor: colors.ochre,
  },
  pressed: {
    opacity: 0.84,
  },
});
