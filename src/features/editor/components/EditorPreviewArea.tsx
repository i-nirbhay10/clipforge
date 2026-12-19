import React, { useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, StudioGradient } from '../../../components';
import { FILTER_PRESETS } from '../../filters/data/filtersCatalog';
import { useEditorUiStore } from '../../../store/useEditorUiStore';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import {
  AspectRatioPreset,
  CanvasBackground,
  TimelineClip,
} from '../../../types';
import {
  evaluateClipKeyframes,
  formatTimecode,
  triggerHapticImpact,
  triggerHapticTick,
} from '../../../utils';
import { NativeVideoSurface } from './NativeVideoSurface';

interface EditorPreviewAreaProps {
  isActive?: boolean;
  compact?: boolean;
  stageOverlay?: React.ReactNode;
  aspectRatio: AspectRatioPreset;
  resolutionLabel?: string;
  canvasBackground?: CanvasBackground;
  activeVideoClip: TimelineClip | null;
  activeOverlays: TimelineClip[];
  playheadMs?: number;
  totalDurationMs: number;
  isPlaying: boolean;
  isFullscreen: boolean;
  isOriginalMuted?: boolean;
  onToggleOriginalMute?: () => void;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
  onAddMedia: () => void;
  onStepFrame?: (direction: -1 | 1) => void;
}

function LiveVideoSeekBridgeBase({
  active,
  clip,
  isPlaying,
  explicitPlayheadMs,
}: {
  active: boolean;
  clip: TimelineClip;
  isPlaying: boolean;
  explicitPlayheadMs?: number;
}) {
  const storePlayheadMs = useEditorUiStore(state =>
    explicitPlayheadMs !== undefined ? explicitPlayheadMs : state.playheadMs,
  );
  const currentMs = explicitPlayheadMs ?? storePlayheadMs;
  const elapsedInClip = Math.max(0, currentMs - clip.timelineStartMs);
  const remainingInClip = Math.max(
    0,
    clip.timelineStartMs + clip.timelineDurationMs - currentMs,
  );
  let fadeGain = 1;
  if (clip.fadeInMs > 0 && elapsedInClip < clip.fadeInMs) {
    fadeGain = Math.min(fadeGain, Math.max(0, elapsedInClip / clip.fadeInMs));
  }
  if (clip.fadeOutMs > 0 && remainingInClip < clip.fadeOutMs) {
    fadeGain = Math.min(
      fadeGain,
      Math.max(0, remainingInClip / clip.fadeOutMs),
    );
  }
  const kfEval = evaluateClipKeyframes(clip, elapsedInClip);
  const effectiveVolume = clip.isMuted
    ? 0
    : Math.max(0, Math.min(1.5, kfEval.volume * fadeGain));
  const rawSeekMs = clip.isReversed
    ? clip.sourceEndMs - elapsedInClip * clip.playbackSpeed
    : clip.sourceStartMs + elapsedInClip * clip.playbackSpeed;
  const clipLocalSeekMs = Math.max(
    clip.sourceStartMs,
    Math.min(Math.max(clip.sourceStartMs, clip.sourceEndMs), rawSeekMs),
  );
  return (
    <NativeVideoSurface
      active={active}
      sourceUri={clip.mediaSourceUri}
      paused={!isPlaying || !active}
      seekPositionMs={clipLocalSeekMs}
      volume={effectiveVolume}
      playbackSpeed={clip.playbackSpeed}
      style={StyleSheet.absoluteFill}
    />
  );
}

const LiveVideoSeekBridge = React.memo(LiveVideoSeekBridgeBase);

function LivePlayheadTimecodeBase({
  explicitPlayheadMs,
}: {
  explicitPlayheadMs?: number;
}) {
  const storePlayheadMs = useEditorUiStore(state =>
    explicitPlayheadMs !== undefined ? explicitPlayheadMs : state.playheadMs,
  );
  return (
    <Text testID="editor-current-time" style={styles.currentTime}>
      {formatTimecode(explicitPlayheadMs ?? storePlayheadMs)}
    </Text>
  );
}

const LivePlayheadTimecode = React.memo(LivePlayheadTimecodeBase);

const LEGACY_FILTER_TINTS: Record<string, { color: string; opacity: number }> = {
  vivid: { color: '#8B5CF6', opacity: 0.16 },
  noir: { color: '#09090B', opacity: 0.45 },
  warm: { color: '#F59E0B', opacity: 0.18 },
  cool: { color: '#3B82F6', opacity: 0.2 },
  cyber: { color: '#A855F7', opacity: 0.26 },
};

const VHS_SCANLINE_POSITIONS = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84];

function getAspectMultiplier(preset: AspectRatioPreset): number {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '9:16':
    default:
      return 9 / 16;
  }
}

function resolveFilterGrade(
  clip: TimelineClip | null,
): { color: string; opacity: number } | null {
  const filterEffect = clip?.effects.find(e => e.type.startsWith('filter:'));
  if (!filterEffect) {
    return null;
  }
  const presetId = filterEffect.type.replace('filter:', '');
  const intensity = Math.max(0, Math.min(1, filterEffect.intensity ?? 0.8));
  const catalogMatch = FILTER_PRESETS.find(item => item.id === presetId);
  if (catalogMatch) {
    if (catalogMatch.id === 'none' || catalogMatch.maxOpacity <= 0) {
      return null;
    }
    return {
      color: catalogMatch.overlayColor,
      opacity: Math.min(0.75, catalogMatch.maxOpacity * intensity),
    };
  }
  const legacy = LEGACY_FILTER_TINTS[presetId];
  if (legacy) {
    return {
      color: legacy.color,
      opacity: Math.min(0.75, legacy.opacity * intensity),
    };
  }
  return null;
}

function EditorPreviewAreaBase({
  isActive = true,
  compact = false,
  stageOverlay,
  aspectRatio,
  resolutionLabel = '1080p',
  canvasBackground,
  activeVideoClip,
  activeOverlays,
  playheadMs,
  totalDurationMs,
  isPlaying,
  isFullscreen,
  isOriginalMuted = false,
  onToggleOriginalMute,
  onTogglePlay,
  onToggleFullscreen,
  onAddMedia,
  onStepFrame,
}: EditorPreviewAreaProps) {
  const { width, height } = useWindowDimensions();
  const [measuredStage, setMeasuredStage] = useState<{
    w: number;
    h: number;
  } | null>(null);

  // Only subscribe to live playhead updates when a visible clip uses keyframes or an incoming transition
  const needsLiveTimelineEval = Boolean(
    activeVideoClip?.keyframes.length ||
      activeVideoClip?.transitionIn ||
      activeOverlays.some(ov => ov.keyframes.length > 0),
  );
  const liveEvalPlayheadMs = useEditorUiStore(state =>
    needsLiveTimelineEval ? (playheadMs ?? state.playheadMs) : 0,
  );

  const handleStageLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    if (w > 40 && h > 40) {
      setMeasuredStage(prev =>
        prev && Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2
          ? prev
          : { w, h },
      );
    }
  };

  const renderCanvas = (maxW: number, maxH: number) => {
    const ratio = getAspectMultiplier(aspectRatio);
    let canvasW = maxW;
    let canvasH = canvasW / ratio;
    if (canvasH > maxH) {
      canvasH = maxH;
      canvasW = canvasH * ratio;
    }

    const frameW = Math.round(canvasW);
    const frameH = Math.round(canvasH);

    const filterGrade = resolveFilterGrade(activeVideoClip);
    const visualEffect = activeVideoClip?.effects.find(e =>
      e.type.startsWith('effect:'),
    );
    const effectPreset = visualEffect?.type.replace('effect:', '');
    const effectIntensity = Math.max(
      0,
      Math.min(1, visualEffect?.intensity ?? 0.75),
    );
    const videoLocalMs = activeVideoClip
      ? Math.max(0, liveEvalPlayheadMs - activeVideoClip.timelineStartMs)
      : 0;
    const videoKf = activeVideoClip
      ? evaluateClipKeyframes(activeVideoClip, videoLocalMs)
      : null;
    const rotation = videoKf?.rotationDeg ?? activeVideoClip?.transform.rotationDeg ?? 0;
    const baseScale = videoKf?.scale ?? activeVideoClip?.transform.scale ?? 1;
    const basePosX = videoKf?.positionX ?? activeVideoClip?.transform.position.x ?? 0;
    const basePosY = videoKf?.positionY ?? activeVideoClip?.transform.position.y ?? 0;
    const flipX = activeVideoClip?.transform.flipH ? -1 : 1;
    const flipY = activeVideoClip?.transform.flipV ? -1 : 1;
    const baseOpacity = videoKf?.opacity ?? activeVideoClip?.opacity ?? 1;
    const cropPreset = activeVideoClip?.transform.cropPreset ?? 'original';
    const colorGrade = activeVideoClip?.colorGrading;
    const activeMask = activeVideoClip?.mask;
    const activeChroma = activeVideoClip?.chromaKey;

    // Live incoming scene transition blend while playhead is inside transitionIn window
    const transitionIn = activeVideoClip?.transitionIn ?? null;
    let transOpacity = 1;
    let transTranslateX = 0;
    let transScale = 1;
    let transFlashOpacity = 0;
    if (transitionIn && transitionIn.durationMs > 0 && videoLocalMs < transitionIn.durationMs) {
      const p = Math.max(0, Math.min(1, videoLocalMs / transitionIn.durationMs));
      switch (transitionIn.type) {
        case 'fade':
          transOpacity = p;
          break;
        case 'slideLeft':
          transTranslateX = (1 - p) * frameW * 0.45;
          break;
        case 'zoomIn':
          transOpacity = 0.25 + p * 0.75;
          transScale = 0.7 + p * 0.3;
          break;
        case 'whipBlur':
          transTranslateX = (1 - p) * frameW * 0.35;
          transOpacity = 0.4 + p * 0.6;
          break;
        case 'flashWhite':
          transFlashOpacity = (1 - p) * 0.85;
          break;
        case 'cube3d':
          transScale = 0.65 + p * 0.35;
          transOpacity = 0.3 + p * 0.7;
          break;
        default:
          break;
      }
    }

    const scale = baseScale * transScale;
    const clipOpacity = Math.max(0, Math.min(1, baseOpacity * transOpacity));

    const bgMode = canvasBackground?.mode ?? 'solid';
    const bgColor = canvasBackground?.color ?? '#111413';
    const bgGrad = canvasBackground?.gradientColors ?? ['#005C55', '#173532'];
    const bgBlur = canvasBackground?.blurAmount ?? 0;

    // Crop preset frame dimensions (when user selects a non-original crop)
    let cropFrameStyle: {
      width: number;
      height: number;
      overflow: 'hidden';
    } | null = null;
    if (cropPreset !== 'original') {
      const cropRatio = getAspectMultiplier(cropPreset);
      let cw = frameW;
      let ch = cw / cropRatio;
      if (ch > frameH) {
        ch = frameH;
        cw = ch * cropRatio;
      }
      cropFrameStyle = {
        width: Math.round(cw),
        height: Math.round(ch),
        overflow: 'hidden',
      };
    }

    // Mask framing style applied to the active video layer
    const maskShape = activeMask?.shape ?? 'none';
    const maskScale = activeMask?.size ?? 0.85;
    const maskFrameStyle =
      maskShape === 'circle'
        ? {
            width: Math.round(Math.min(frameW, frameH) * maskScale),
            height: Math.round(Math.min(frameW, frameH) * maskScale),
            borderRadius: Math.round(Math.min(frameW, frameH) * maskScale * 0.5),
            overflow: 'hidden' as const,
          }
        : maskShape === 'rounded'
          ? {
              width: Math.round(frameW * maskScale),
              height: Math.round(frameH * maskScale),
              borderRadius: 24,
              overflow: 'hidden' as const,
            }
          : maskShape === 'rectangle'
            ? {
                width: Math.round(frameW * maskScale),
                height: Math.round(frameH * maskScale),
                borderRadius: 4,
                overflow: 'hidden' as const,
              }
            : maskShape === 'split'
              ? {
                  width: Math.round(frameW * 0.52),
                  height: frameH,
                  overflow: 'hidden' as const,
                }
              : maskShape === 'filmstrip'
                ? {
                    width: frameW,
                    height: Math.round(frameH * Math.max(0.45, maskScale * 0.68)),
                    overflow: 'hidden' as const,
                  }
                : null;

    return (
      <View
        style={[
          styles.canvasFrame,
          { width: frameW, height: frameH, backgroundColor: bgColor },
        ]}>
        {/* Canvas Background Layer (Solid / Gradient / Blurred Backdrop) */}
        {bgMode === 'gradient' ? (
          <StudioGradient colors={bgGrad} direction="diagonal" />
        ) : null}
        {bgMode === 'blur' && activeVideoClip?.thumbnailUri ? (
          <Image
            source={{ uri: activeVideoClip.thumbnailUri }}
            blurRadius={Math.max(4, Math.round(bgBlur * 22))}
            style={styles.coverBgImage}
            resizeMode="cover"
          />
        ) : null}

        {activeVideoClip ? (
          <View
            testID="preview-video-layer"
            style={[
              maskFrameStyle ?? cropFrameStyle ?? styles.mediaLayer,
              {
                opacity: clipOpacity,
                transform: [
                  { translateX: basePosX * frameW + transTranslateX },
                  { translateY: basePosY * frameH },
                  { scale },
                  { scaleX: flipX },
                  { scaleY: flipY },
                  { rotate: `${rotation}deg` },
                ],
              },
            ]}>
            {activeVideoClip.type === 'video' &&
            activeVideoClip.mediaSourceUri ? (
              <>
                {activeVideoClip.thumbnailUri ? (
                  <Image
                    source={{ uri: activeVideoClip.thumbnailUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                ) : null}
                <LiveVideoSeekBridge
                  active={isActive}
                  clip={activeVideoClip}
                  isPlaying={isPlaying}
                  explicitPlayheadMs={playheadMs}
                />
              </>
            ) : activeVideoClip.thumbnailUri ||
              activeVideoClip.mediaSourceUri ? (
              <Image
                source={{
                  uri:
                    activeVideoClip.thumbnailUri ??
                    activeVideoClip.mediaSourceUri ??
                    undefined,
                }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.emptyMediaFill}>
                <AppIcon name="film" size={28} color={colors.accent} />
                <Text style={styles.clipLabel}>
                  {activeVideoClip.displayName}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <Pressable
            testID="preview-add-media-button"
            onPress={onAddMedia}
            style={styles.emptyCanvasCta}>
            <View style={styles.emptyPlusWrap}>
              <AppIcon name="plus" size={18} color={colors.textPrimary} />
            </View>
            <Text style={styles.emptyTitle}>Tap to Add Media</Text>
            <Text style={styles.emptySub}>{aspectRatio} Canvas</Text>
          </Pressable>
        )}

        {/* Live Color Grading Adjustments (Exposure, Contrast, Warmth, Saturation) */}
        {colorGrade && Math.abs(colorGrade.exposure) > 0.02 ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              colorGrade.exposure > 0
                ? styles.gradeExposeLight
                : styles.gradeExposeDark,
              { opacity: Math.min(0.42, Math.abs(colorGrade.exposure) * 0.4) },
            ]}
          />
        ) : null}
        {colorGrade && Math.abs(colorGrade.warmth) > 0.02 ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              colorGrade.warmth > 0 ? styles.gradeWarm : styles.gradeCool,
              { opacity: Math.min(0.32, Math.abs(colorGrade.warmth) * 0.3) },
            ]}
          />
        ) : null}
        {colorGrade && Math.abs(colorGrade.contrast) > 0.02 ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              colorGrade.contrast > 0
                ? styles.gradeContrastHigh
                : styles.gradeContrastSoft,
              { opacity: Math.min(0.24, Math.abs(colorGrade.contrast) * 0.22) },
            ]}
          />
        ) : null}
        {colorGrade && Math.abs(colorGrade.saturation) > 0.02 ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              colorGrade.saturation > 0
                ? styles.gradeSatBoost
                : styles.gradeSatMute,
              {
                opacity: Math.min(0.32, Math.abs(colorGrade.saturation) * 0.28),
              },
            ]}
          />
        ) : null}
        {activeChroma?.enabled ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.chromaOutline,
              { borderColor: activeChroma.keyColor },
            ]}
          />
        ) : null}
        {transFlashOpacity > 0.01 ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.gradeExposeLight,
              { opacity: transFlashOpacity },
            ]}
          />
        ) : null}

        {/* Live Color Filter overlay matching Filters & Effects Studio */}
        {filterGrade ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: filterGrade.color,
                opacity: filterGrade.opacity,
              },
            ]}
          />
        ) : null}

        {/* Live Visual Effects matching Filters & Effects Studio */}
        {effectPreset === 'glitch' ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View
              style={[
                styles.glitchBarPink,
                { top: frameH * 0.22, opacity: 0.45 * effectIntensity },
              ]}
            />
            <View
              style={[
                styles.glitchBarCyan,
                { top: frameH * 0.56, opacity: 0.5 * effectIntensity },
              ]}
            />
            <View
              style={[
                styles.glitchBarPurple,
                { top: frameH * 0.74, opacity: 0.38 * effectIntensity },
              ]}
            />
          </View>
        ) : null}

        {effectPreset === 'blur' ? (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.blurVeil,
              { opacity: 0.35 + effectIntensity * 0.45 },
            ]}
          />
        ) : null}

        {effectPreset === 'lightLeaks' ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View
              style={[
                styles.leakWarmOrb,
                {
                  width: frameW * 0.86,
                  height: frameW * 0.86,
                  borderRadius: frameW * 0.43,
                  opacity: 0.36 * effectIntensity,
                },
              ]}
            />
            <View
              style={[
                styles.leakPurpleOrb,
                {
                  width: frameW * 0.8,
                  height: frameW * 0.8,
                  borderRadius: frameW * 0.4,
                  opacity: 0.38 * effectIntensity,
                },
              ]}
            />
          </View>
        ) : null}

        {effectPreset === 'vhs' ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {VHS_SCANLINE_POSITIONS.map(pos => (
              <View
                key={pos}
                style={[
                  styles.vhsScanline,
                  { top: frameH * pos, opacity: 0.22 * effectIntensity },
                ]}
              />
            ))}
          </View>
        ) : null}

        {effectPreset === 'motionBlur' ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View
              style={[
                styles.motionStreakLeft,
                { opacity: 0.34 * effectIntensity },
              ]}
            />
            <View
              style={[
                styles.motionStreakRight,
                { opacity: 0.34 * effectIntensity },
              ]}
            />
          </View>
        ) : null}

        {effectPreset === 'cinema' || effectPreset === 'cinematic' ? (
          <>
            <View pointerEvents="none" style={styles.cinemaBarTop} />
            <View pointerEvents="none" style={styles.cinemaBarBottom} />
          </>
        ) : null}

        {effectPreset === 'vignette' || effectPreset === 'cinematic' ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.vignetteFrame]}
          />
        ) : null}

        {effectPreset === 'glow' ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.glowFrame]}
          />
        ) : null}

        {/* Live Text, Captions, PiP Image & Sticker Overlays */}
        {activeOverlays.map(overlay => {
          const isSticker = overlay.type === 'sticker';
          const isPipImage = overlay.type === 'image';
          const textStyle = overlay.textStyle;
          const ovLocalMs = Math.max(
            0,
            liveEvalPlayheadMs - overlay.timelineStartMs,
          );
          const ovKf = evaluateClipKeyframes(overlay, ovLocalMs);
          const posX = ovKf.positionX;
          const posY = ovKf.positionY;
          const hasCustomPos = posX !== 0 || posY !== 0;
          const rotDeg = ovKf.rotationDeg;
          const overlayScale = ovKf.scale || 1;
          const overlayOpacity = ovKf.opacity ?? 1;

          if (isPipImage) {
            const pipW = Math.round(frameW * Math.max(0.24, Math.min(0.75, overlayScale)));
            const pipH = Math.round(pipW * 1.25);
            return (
              <View
                key={overlay.id}
                pointerEvents="none"
                style={[
                  styles.pipOverlayFrame,
                  {
                    width: pipW,
                    height: pipH,
                    opacity: overlayOpacity,
                    transform: [
                      { translateX: posX * frameW },
                      { translateY: posY * frameH },
                      { rotate: `${rotDeg}deg` },
                    ],
                  },
                ]}>
                {overlay.thumbnailUri || overlay.mediaSourceUri ? (
                  <Image
                    source={{
                      uri:
                        overlay.thumbnailUri ??
                        overlay.mediaSourceUri ??
                        undefined,
                    }}
                    style={styles.coverBgImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.pipFallback}>
                    <AppIcon name="pip" size={16} color="#FFFFFF" />
                  </View>
                )}
              </View>
            );
          }

          if (isSticker) {
            const isEmoji = overlay.stickerCategory === 'emoji';
            const stickerBg =
              textStyle?.backgroundColor &&
              textStyle.backgroundColor !== 'transparent'
                ? textStyle.backgroundColor
                : undefined;
            return (
              <View
                key={overlay.id}
                pointerEvents="none"
                style={[
                  styles.overlayNode,
                  !hasCustomPos && styles.stickerAnchor,
                  {
                    opacity: overlayOpacity,
                    transform: [
                      { translateX: posX * frameW },
                      { translateY: posY * frameH },
                      { scale: overlayScale },
                      { rotate: `${rotDeg}deg` },
                    ],
                  },
                ]}>
                <View
                  style={[
                    !isEmoji && styles.stickerBadge,
                    !isEmoji && stickerBg ? { backgroundColor: stickerBg } : null,
                  ]}>
                  <Text
                    style={[
                      styles.overlayText,
                      isEmoji ? styles.emojiStickerText : styles.stickerTextSize,
                      { color: textStyle?.color ?? '#FFFFFF' },
                    ]}>
                    {textStyle?.content ?? overlay.displayName}
                  </Text>
                </View>
              </View>
            );
          }

          const hasBg = Boolean(
            textStyle?.backgroundColor &&
              textStyle.backgroundColor !== 'transparent',
          );
          const fontSize = Math.max(
            11,
            Math.min(34, Math.round((textStyle?.fontSize ?? 22) * (isFullscreen ? 0.92 : 0.72))),
          );

          const dynamicTextStyle = {
            color: textStyle?.color ?? '#FFFFFF',
            fontSize,
            fontFamily:
              textStyle?.fontFamily && textStyle.fontFamily !== 'System'
                ? textStyle.fontFamily
                : undefined,
            textAlign: textStyle?.alignment ?? 'center',
            textShadowColor:
              textStyle?.strokeWidth && textStyle.strokeColor
                ? textStyle.strokeColor
                : 'rgba(0, 0, 0, 0.75)',
            textShadowRadius:
              textStyle?.strokeWidth && textStyle.strokeWidth > 0
                ? textStyle.strokeWidth * 2.4
                : 3,
          } as const;

          return (
            <View
              key={overlay.id}
              pointerEvents="none"
              style={[
                styles.overlayNode,
                !hasCustomPos && hasBg && styles.captionAnchor,
                {
                  transform: [
                    { translateX: posX * frameW },
                    { translateY: posY * frameH },
                    { rotate: `${rotDeg}deg` },
                  ],
                },
              ]}>
              <View
                style={[
                  hasBg && styles.textBackgroundPill,
                  hasBg && {
                    backgroundColor: textStyle?.backgroundColor ?? undefined,
                  },
                ]}>
                <Text
                  style={[
                    styles.overlayText,
                    textStyle?.isBold === false && styles.overlayTextRegular,
                    textStyle?.isItalic && styles.overlayTextItalic,
                    dynamicTextStyle,
                  ]}>
                  {textStyle?.content ?? overlay.displayName}
                </Text>
              </View>
            </View>
          );
        })}
        {/* Floating Status Badges (Resolution, Reverse, Chroma Key, Mask, Crop) */}
        {activeVideoClip ? (
          <View pointerEvents="none" style={styles.statusStack}>
            <View style={styles.resolutionPill}>
              <Text style={styles.resolutionPillText}>{resolutionLabel}</Text>
            </View>
            {cropPreset !== 'original' ? (
              <View style={styles.accentBadge}>
                <Text style={styles.accentBadgeText}>{cropPreset}</Text>
              </View>
            ) : null}
            {activeVideoClip.isReversed ? (
              <View style={styles.accentBadge}>
                <Text style={styles.accentBadgeText}>REV</Text>
              </View>
            ) : null}
            {activeChroma?.enabled ? (
              <View style={styles.accentBadge}>
                <Text style={styles.accentBadgeText}>KEY</Text>
              </View>
            ) : null}
            {maskShape !== 'none' ? (
              <View style={styles.accentBadge}>
                <Text style={styles.accentBadgeText}>
                  {maskShape.toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderTransport = (inFullscreen: boolean) => (
    <View
      style={[
        styles.transportBar,
        inFullscreen && styles.transportFullscreen,
      ]}>
      {/* Left: Mute Original Audio + Current Playhead Timecode */}
      <View style={styles.timeReadout}>
        {onToggleOriginalMute && !inFullscreen ? (
          <Pressable
            testID="editor-transport-mute"
            accessibilityRole="button"
            accessibilityLabel={
              isOriginalMuted ? 'Unmute video audio' : 'Mute video audio'
            }
            hitSlop={6}
            onPress={() => {
              triggerHapticImpact();
              onToggleOriginalMute();
            }}
            style={({ pressed }) => [
              styles.transportIconBtn,
              pressed && styles.fullscreenBtnPressed,
            ]}>
            <AppIcon
              name={isOriginalMuted ? 'volumeMute' : 'volume'}
              size={16}
              color={isOriginalMuted ? colors.danger : colors.textSecondary}
            />
          </Pressable>
        ) : null}
        <LivePlayheadTimecode explicitPlayheadMs={playheadMs} />
      </View>

      {/* Center: Prev / Deep Teal Play-Pause / Next */}
      <View style={styles.centerTransport}>
        {onStepFrame ? (
          <Pressable
            testID={inFullscreen ? 'fullscreen-step-back' : 'editor-step-back'}
            accessibilityRole="button"
            accessibilityLabel="Previous frame"
            hitSlop={6}
            onPress={() => {
              triggerHapticTick(30);
              onStepFrame(-1);
            }}
            style={({ pressed }) => [
              styles.stepBtn,
              pressed && styles.fullscreenBtnPressed,
            ]}>
            <AppIcon name="stepBack" size={16} color={colors.textSecondary} />
          </Pressable>
        ) : null}

        <Pressable
          testID={inFullscreen ? 'fullscreen-play-pause' : 'editor-play-pause'}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={() => {
            triggerHapticImpact();
            onTogglePlay();
          }}
          style={({ pressed }) => [
            styles.playButton,
            pressed && styles.playButtonPressed,
          ]}>
          <AppIcon
            name={isPlaying ? 'pause' : 'play'}
            size={15}
            color={colors.onPrimary}
          />
        </Pressable>

        {onStepFrame ? (
          <Pressable
            testID={
              inFullscreen ? 'fullscreen-step-forward' : 'editor-step-forward'
            }
            accessibilityRole="button"
            accessibilityLabel="Next frame"
            hitSlop={6}
            onPress={() => {
              triggerHapticTick(30);
              onStepFrame(1);
            }}
            style={({ pressed }) => [
              styles.stepBtn,
              pressed && styles.fullscreenBtnPressed,
            ]}>
            <AppIcon name="stepForward" size={16} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Right: Total Duration + Fullscreen */}
      <View style={styles.rightTransport}>
        <Text testID="editor-total-duration" style={styles.totalTime}>
          {formatTimecode(totalDurationMs)}
        </Text>
        <Pressable
          testID={
            inFullscreen ? 'exit-fullscreen-button' : 'editor-fullscreen-button'
          }
          accessibilityRole="button"
          accessibilityLabel={
            inFullscreen ? 'Exit fullscreen preview' : 'Fullscreen preview'
          }
          hitSlop={4}
          onPress={onToggleFullscreen}
          style={({ pressed }) => [
            styles.fullscreenBtn,
            pressed && styles.fullscreenBtnPressed,
          ]}>
          <AppIcon
            name={inFullscreen ? 'close' : 'fullscreen'}
            size={16}
            color={inFullscreen ? '#FFFFFF' : colors.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );

  const isSmallScreen = height < 720;
  const fallbackMaxW = width - spacing.lg * 2;
  const fallbackMaxH = compact
    ? Math.min(height * (isSmallScreen ? 0.22 : 0.28), 230)
    : Math.min(height * (isSmallScreen ? 0.36 : 0.44), 380);
  const stageMaxW = measuredStage
    ? Math.max(80, measuredStage.w - 28)
    : fallbackMaxW;
  const stageMaxH = measuredStage
    ? Math.max(76, measuredStage.h - 18)
    : fallbackMaxH;

  return (
    <View style={styles.wrapper}>
      <View
        onLayout={handleStageLayout}
        style={[styles.stage, compact && styles.stageCompact]}>
        {renderCanvas(stageMaxW, stageMaxH)}
        {stageOverlay}
      </View>
      {renderTransport(false)}

      <Modal
        visible={isFullscreen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onToggleFullscreen}>
        <SafeAreaView style={styles.fullscreenModal} edges={['top', 'bottom']}>
          <View style={styles.fullscreenStage}>
            {renderCanvas(width - spacing.md * 2, height * 0.76)}
          </View>
          {renderTransport(true)}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

export const EditorPreviewArea = React.memo(EditorPreviewAreaBase);

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    flexGrow: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    backgroundColor: colors.background,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.compact,
    minHeight: 112,
    position: 'relative',
  },
  stageCompact: {
    paddingVertical: 2,
    minHeight: 90,
  },
  canvasFrame: {
    backgroundColor: colors.canvasSurface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...shadows.elevated,
  },
  mediaLayer: {
    width: '100%',
    height: '100%',
  },
  emptyMediaFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.secondaryBackground,
  },
  clipLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  emptyCanvasCta: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: spacing.md,
  },
  emptyPlusWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#F5F7F4',
    textAlign: 'center',
  },
  emptySub: {
    ...typography.caption,
    fontSize: 11.5,
    color: 'rgba(245, 247, 244, 0.72)',
    textAlign: 'center',
  },
  blurVeil: {
    backgroundColor: 'rgba(203, 213, 225, 0.24)',
    borderWidth: 6,
    borderColor: 'rgba(139, 92, 246, 0.18)',
  },
  glitchBarPink: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: '#EC4899',
  },
  glitchBarCyan: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#22D3EE',
  },
  glitchBarPurple: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: '#8B5CF6',
  },
  leakWarmOrb: {
    position: 'absolute',
    top: '-18%',
    left: '-22%',
    backgroundColor: '#F59E0B',
  },
  leakPurpleOrb: {
    position: 'absolute',
    bottom: '-18%',
    right: '-20%',
    backgroundColor: '#A855F7',
  },
  vhsScanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.2,
    backgroundColor: '#FFFFFF',
  },
  motionStreakLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '28%',
    backgroundColor: '#3B82F6',
  },
  motionStreakRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '28%',
    backgroundColor: '#22D3EE',
  },
  cinemaBarTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  cinemaBarBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  vignetteFrame: {
    borderWidth: 16,
    borderColor: 'rgba(0, 0, 0, 0.42)',
  },
  glowFrame: {
    borderWidth: 4,
    borderColor: 'rgba(255, 138, 0, 0.55)',
  },
  overlayNode: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    maxWidth: '92%',
  },
  captionAnchor: {
    bottom: 14,
    left: 10,
    right: 10,
  },
  stickerAnchor: {
    top: 10,
    right: 10,
  },
  textBackgroundPill: {
    borderRadius: radii.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  stickerBadge: {
    backgroundColor: colors.gradientPurple,
    borderRadius: radii.xs,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  overlayText: {
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  overlayTextRegular: {
    fontWeight: '400',
  },
  overlayTextItalic: {
    fontStyle: 'italic',
  },
  stickerTextSize: {
    fontSize: 11,
  },
  resolutionPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(46, 49, 47, 0.88)',
  },
  resolutionPillText: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '600',
    color: '#EFF1EE',
  },
  transportBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: spacing.compact,
    marginBottom: spacing.xs + 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    gap: spacing.xs,
    ...shadows.card,
  },
  transportFullscreen: {
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.canvasSurface,
  },
  transportIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  timeReadout: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  currentTime: {
    ...typography.mono,
    fontSize: 10,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalTime: {
    ...typography.mono,
    fontSize: 10,
    color: colors.textSecondary,
  },
  centerTransport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  playButtonPressed: {
    backgroundColor: colors.primaryContainer,
  },
  rightTransport: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  fullscreenBtn: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenBtnPressed: {
    backgroundColor: colors.elevatedSurface,
  },
  fullscreenModal: {
    flex: 1,
    backgroundColor: colors.canvasSurface,
    justifyContent: 'space-between',
  },
  fullscreenStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  gradeExposeLight: {
    backgroundColor: '#FFFFFF',
  },
  gradeExposeDark: {
    backgroundColor: '#000000',
  },
  gradeWarm: {
    backgroundColor: '#D97706',
  },
  gradeCool: {
    backgroundColor: '#0F766E',
  },
  gradeContrastHigh: {
    backgroundColor: '#111413',
  },
  gradeContrastSoft: {
    backgroundColor: '#F5F7F4',
  },
  gradeSatBoost: {
    backgroundColor: '#EC4899',
  },
  gradeSatMute: {
    backgroundColor: '#6B7280',
  },
  chromaOutline: {
    borderWidth: 2.5,
    borderStyle: 'dashed',
  },
  pipOverlayFrame: {
    position: 'absolute',
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#191C1B',
    ...shadows.elevated,
  },
  pipFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#005C55',
  },
  emojiStickerText: {
    fontSize: 28,
    lineHeight: 34,
  },
  statusStack: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  accentBadge: {
    backgroundColor: colors.ochre,
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  accentBadgeText: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
