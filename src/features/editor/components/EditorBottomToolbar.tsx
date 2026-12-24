import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppIcon, AppIconName } from '../../../components';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { triggerHapticSelection } from '../../../utils';

export type EditorToolId =
  | 'edit'
  | 'audio'
  | 'text'
  | 'stickers'
  | 'effects'
  | 'filters'
  | 'captions'
  | 'canvas'
  | 'transitions'
  | 'animations'
  | 'advanced';

export type ToolbarElementContext =
  | 'video'
  | 'audio'
  | 'text'
  | 'overlay'
  | 'fx'
  | 'transition'
  | 'all';

export type ContextActionId =
  // Video context
  | 'video-trim'
  | 'video-split'
  | 'video-crop'
  | 'video-speed'
  | 'video-volume'
  | 'video-filters'
  | 'video-transitions'
  | 'video-copy'
  | 'video-paste'
  | 'video-delete'
  // Audio context
  | 'audio-trim'
  | 'audio-split'
  | 'audio-volume'
  | 'audio-fade'
  | 'audio-mute'
  | 'audio-fx'
  | 'audio-copy'
  | 'audio-delete'
  // Text & Captions context
  | 'text-font'
  | 'text-size'
  | 'text-color'
  | 'text-align'
  | 'text-spacing'
  | 'text-style'
  | 'text-animate'
  | 'text-duplicate'
  | 'text-delete'
  // Stickers & Overlays context
  | 'overlay-resize'
  | 'overlay-rotate'
  | 'overlay-opacity'
  | 'overlay-position'
  | 'overlay-animate'
  | 'overlay-duplicate'
  | 'overlay-delete'
  // Effects & Filters context
  | 'fx-intensity'
  | 'fx-duration'
  | 'fx-adjust'
  // Transition seam context
  | 'transition-preset'
  | 'transition-duration'
  | 'transition-apply-all'
  | 'transition-studio';

interface ToolSpec {
  id: EditorToolId;
  label: string;
  icon: AppIconName;
}

interface ContextActionSpec {
  id: ContextActionId;
  label: string;
  icon: AppIconName;
}

export const EDITOR_TOOLS: readonly ToolSpec[] = [
  { id: 'edit', label: 'Edit', icon: 'scissors' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'text', label: 'Text', icon: 'text' },
  { id: 'filters', label: 'Color', icon: 'sliders' },
  { id: 'effects', label: 'Effects', icon: 'sparkles' },
  { id: 'transitions', label: 'Transitions', icon: 'transition' },
  { id: 'animations', label: 'Animate', icon: 'keyframe' },
  { id: 'stickers', label: 'Stickers', icon: 'sticker' },
  { id: 'captions', label: 'Captions', icon: 'captions' },
  { id: 'canvas', label: 'Canvas', icon: 'aspect' },
  { id: 'advanced', label: 'Advanced', icon: 'layers' },
] as const;

export const CONTEXT_ACTIONS_BY_ELEMENT: Record<
  Exclude<ToolbarElementContext, 'all'>,
  readonly ContextActionSpec[]
> = {
  video: [
    { id: 'video-delete', label: 'Delete', icon: 'trash' },
    { id: 'video-trim', label: 'Trim', icon: 'scissors' },
    { id: 'video-split', label: 'Split', icon: 'compare' },
    { id: 'video-crop', label: 'Crop', icon: 'crop' },
    { id: 'video-speed', label: 'Speed', icon: 'gauge' },
    { id: 'video-volume', label: 'Volume', icon: 'volume' },
    { id: 'video-filters', label: 'Filters', icon: 'sliders' },
    { id: 'video-transitions', label: 'Transitions', icon: 'transition' },
    { id: 'video-copy', label: 'Copy', icon: 'copy' },
    { id: 'video-paste', label: 'Paste', icon: 'plus' },
  ],
  audio: [
    { id: 'audio-delete', label: 'Delete', icon: 'trash' },
    { id: 'audio-trim', label: 'Trim', icon: 'scissors' },
    { id: 'audio-split', label: 'Split', icon: 'compare' },
    { id: 'audio-volume', label: 'Volume', icon: 'volume' },
    { id: 'audio-fade', label: 'Fade', icon: 'sliders' },
    { id: 'audio-mute', label: 'Mute', icon: 'volumeMute' },
    { id: 'audio-fx', label: 'Audio FX', icon: 'sparkles' },
    { id: 'audio-copy', label: 'Copy', icon: 'copy' },
  ],
  text: [
    { id: 'text-delete', label: 'Delete', icon: 'trash' },
    { id: 'text-font', label: 'Font', icon: 'text' },
    { id: 'text-size', label: 'Size', icon: 'fullscreen' },
    { id: 'text-color', label: 'Color', icon: 'palette' },
    { id: 'text-align', label: 'Align', icon: 'list' },
    { id: 'text-spacing', label: 'Spacing', icon: 'sliders' },
    { id: 'text-style', label: 'Style', icon: 'edit' },
    { id: 'text-animate', label: 'Animate', icon: 'keyframe' },
    { id: 'text-duplicate', label: 'Copy', icon: 'copy' },
  ],
  overlay: [
    { id: 'overlay-delete', label: 'Delete', icon: 'trash' },
    { id: 'overlay-resize', label: 'Resize', icon: 'fullscreen' },
    { id: 'overlay-rotate', label: 'Rotate', icon: 'rotate' },
    { id: 'overlay-opacity', label: 'Opacity', icon: 'eye' },
    { id: 'overlay-position', label: 'Position', icon: 'pip' },
    { id: 'overlay-animate', label: 'Animate', icon: 'keyframe' },
    { id: 'overlay-duplicate', label: 'Copy', icon: 'copy' },
  ],
  fx: [
    { id: 'fx-intensity', label: 'Intensity', icon: 'sliders' },
    { id: 'fx-duration', label: 'Duration', icon: 'clock' },
    { id: 'fx-adjust', label: 'Adjust', icon: 'palette' },
  ],
  transition: [
    { id: 'transition-preset', label: 'Style', icon: 'transition' },
    { id: 'transition-duration', label: 'Duration', icon: 'clock' },
    { id: 'transition-apply-all', label: 'Apply All', icon: 'check' },
    { id: 'transition-studio', label: 'Studio', icon: 'sparkles' },
  ],
};

const CONTEXT_BADGE_META: Record<
  Exclude<ToolbarElementContext, 'all'>,
  { label: string; icon: AppIconName; warm?: boolean }
> = {
  video: { label: 'Video', icon: 'film' },
  audio: { label: 'Audio', icon: 'audio', warm: true },
  text: { label: 'Text', icon: 'text' },
  overlay: { label: 'Overlay', icon: 'sticker' },
  fx: { label: 'FX', icon: 'sparkles', warm: true },
  transition: { label: 'Trans', icon: 'transition', warm: true },
};

interface EditorBottomToolbarProps {
  activeTool: EditorToolId | null;
  elementContext?: ToolbarElementContext;
  activeContextAction?: ContextActionId | null;
  isSelectedAudioMuted?: boolean;
  hasCopiedClip?: boolean;
  hasSelectedClip?: boolean;
  onSelectTool: (tool: EditorToolId) => void;
  onSelectContextAction?: (action: ContextActionId) => void;
  onPressDeleteSelected?: () => void;
  onPressContextBack?: () => void;
}

function EditorBottomToolbarBase({
  activeTool,
  elementContext = 'all',
  activeContextAction = null,
  isSelectedAudioMuted = false,
  hasCopiedClip = false,
  hasSelectedClip = false,
  onSelectTool,
  onSelectContextAction,
  onPressDeleteSelected,
  onPressContextBack,
}: EditorBottomToolbarProps) {
  const { width } = useWindowDimensions();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Snap horizontal toolbar scroll back to start whenever the selected element context changes
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: 0, animated: true });
  }, [elementContext]);

  const dockInnerWidth = Math.max(
    240,
    Math.min(936, width - spacing.compact * 2 - 6),
  );
  const itemWidth =
    width >= 600
      ? 62
      : width < 360
        ? 46
        : Math.max(48, Math.floor((dockInnerWidth - 16) / 6.4));

  const contextActions =
    elementContext !== 'all'
      ? CONTEXT_ACTIONS_BY_ELEMENT[elementContext]
      : null;
  const badgeMeta =
    elementContext !== 'all' ? CONTEXT_BADGE_META[elementContext] : null;

  // In default 'video' context, also append the remaining global workspace tools after a subtle divider
  // so users have instant Video context tools upfront AND one-swipe access to every studio tool.
  const showAllStudioTools =
    elementContext === 'all' || elementContext === 'video';

  return (
    <View style={styles.outerFooter} testID="editor-bottom-toolbar">
      <View style={styles.floatingDock}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {/* Context Badge / Back-to-All Pill when an element is selected */}
          {badgeMeta ? (
            <Pressable
              testID={`toolbar-context-badge-${elementContext}`}
              accessibilityRole="button"
              accessibilityLabel={`${badgeMeta.label} tools active. Tap for all tools.`}
              onPress={() => {
                triggerHapticSelection();
                onPressContextBack?.();
              }}
              style={({ pressed }) => [
                styles.contextBadge,
                badgeMeta.warm && styles.contextBadgeWarm,
                pressed && styles.toolButtonPressed,
              ]}>
              <AppIcon
                name={elementContext === 'video' ? badgeMeta.icon : 'chevronLeft'}
                size={13}
                color={
                  badgeMeta.warm ? colors.tertiary : colors.onSecondaryContainer
                }
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.contextBadgeText,
                  badgeMeta.warm && styles.contextBadgeTextWarm,
                ]}>
                {badgeMeta.label}
              </Text>
            </Pressable>
          ) : null}

          {/* Dynamic Element-Specific Context Tools */}
          {contextActions
            ?.filter(action => action.id !== 'video-paste' || hasCopiedClip)
            .map(action => {
              const isMuteActive =
                action.id === 'audio-mute' && isSelectedAudioMuted;
              const isDangerAction =
                action.id === 'video-delete' ||
                action.id === 'audio-delete' ||
                action.id === 'text-delete' ||
                action.id === 'overlay-delete';
              const isActive = activeContextAction === action.id || isMuteActive;
              const tint =
                isMuteActive || isDangerAction
                  ? colors.danger
                  : isActive
                    ? colors.onSecondaryContainer
                    : colors.textPrimary;

              return (
                <Pressable
                  key={action.id}
                  testID={`context-tool-${action.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => {
                    triggerHapticSelection();
                    onSelectContextAction?.(action.id);
                  }}
                  style={({ pressed }) => [
                    styles.toolButton,
                    { minWidth: itemWidth },
                    isActive && styles.toolButtonActive,
                    isDangerAction && styles.toolButtonDangerSoft,
                    isMuteActive && styles.toolButtonDanger,
                    pressed && !isActive && styles.toolButtonPressed,
                  ]}>
                  <AppIcon name={action.icon} size={16} color={tint} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.toolLabel,
                      isActive && styles.toolLabelActive,
                      (isMuteActive || isDangerAction) && styles.toolLabelDanger,
                    ]}>
                    {action.id === 'audio-mute' && isSelectedAudioMuted
                      ? 'Unmute'
                      : action.label}
                  </Text>
                </Pressable>
              );
            })}

          {contextActions && showAllStudioTools ? (
            <View style={styles.sectionDivider} />
          ) : null}

          {/* Front Delete action in All Tools mode when a clip is selected */}
          {!contextActions && hasSelectedClip && onPressDeleteSelected ? (
            <Pressable
              testID="editor-tool-delete"
              accessibilityRole="button"
              accessibilityLabel="Delete selected clip"
              onPress={() => {
                triggerHapticSelection();
                onPressDeleteSelected();
              }}
              style={({ pressed }) => [
                styles.toolButton,
                { minWidth: itemWidth },
                styles.toolButtonDangerSoft,
                pressed && styles.toolButtonPressed,
              ]}>
              <AppIcon name="trash" size={16} color={colors.danger} />
              <Text
                numberOfLines={1}
                style={[styles.toolLabel, styles.toolLabelDanger]}>
                Delete
              </Text>
            </Pressable>
          ) : null}

          {/* Full Studio Workspace Tools */}
          {showAllStudioTools
            ? EDITOR_TOOLS.map(tool => {
                const isActive = activeTool === tool.id && !activeContextAction;
                const tint = isActive
                  ? colors.onSecondaryContainer
                  : colors.textSecondary;

                return (
                  <Pressable
                    key={tool.id}
                    testID={`editor-tool-${tool.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    onPress={() => {
                      triggerHapticSelection();
                      onSelectTool(tool.id);
                    }}
                    style={({ pressed }) => [
                      styles.toolButton,
                      { minWidth: itemWidth },
                      isActive && styles.toolButtonActive,
                      pressed && !isActive && styles.toolButtonPressed,
                    ]}>
                    <AppIcon name={tool.icon} size={16} color={tint} />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.toolLabel,
                        isActive && styles.toolLabelActive,
                      ]}>
                      {tool.label}
                    </Text>
                  </Pressable>
                );
              })
            : null}
        </ScrollView>
      </View>
    </View>
  );
}

export const EditorBottomToolbar = React.memo(EditorBottomToolbarBase);

const styles = StyleSheet.create({
  outerFooter: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingHorizontal: spacing.compact,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs + 2,
    backgroundColor: colors.background,
    flexShrink: 0,
  },
  floatingDock: {
    backgroundColor: colors.cardBackground,
    borderRadius: radii.md,
    padding: 3,
    ...shadows.elevated,
  },
  row: {
    flexGrow: 1,
    gap: 3,
    alignItems: 'center',
  },
  contextBadge: {
    minHeight: 40,
    paddingHorizontal: 7,
    borderRadius: radii.sm,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  contextBadgeWarm: {
    backgroundColor: colors.ochreSoft,
  },
  contextBadgeText: {
    ...typography.overline,
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  contextBadgeTextWarm: {
    color: colors.tertiary,
  },
  sectionDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.borderSubtle,
    marginHorizontal: 3,
  },
  toolButton: {
    minHeight: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 3,
    paddingHorizontal: 5,
  },
  toolButtonActive: {
    backgroundColor: colors.secondaryContainer,
  },
  toolButtonDanger: {
    backgroundColor: colors.dangerSoft,
  },
  toolButtonDangerSoft: {
    backgroundColor: 'rgba(186, 26, 26, 0.08)',
  },
  toolButtonPressed: {
    backgroundColor: colors.secondaryBackground,
  },
  toolLabel: {
    ...typography.caption,
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  toolLabelActive: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  toolLabelDanger: {
    color: colors.danger,
    fontWeight: '700',
  },
});
