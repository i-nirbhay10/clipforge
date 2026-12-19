import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import { colors, radii, typography } from '../../../../theme';
import { MaskShape, StickerMotion } from '../../../../types';

/**
 * Miniature animated demonstration of a scene transition between Frame A and Frame B.
 */
export const MiniTransitionThumb = React.memo(function MiniTransitionThumbImpl({
  type,
  active,
}: {
  type: string;
  active: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (type === 'none') {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 950, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 950, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [progress, type]);

  const frameBStyle = useAnimatedStyle(() => {
    const p = progress.value;
    switch (type) {
      case 'fade':
        return { opacity: p };
      case 'slideLeft':
        return { transform: [{ translateX: (1 - p) * 52 }] };
      case 'zoomIn':
        return { opacity: p, transform: [{ scale: 0.45 + p * 0.55 }] };
      case 'whipBlur':
        return {
          opacity: 0.35 + p * 0.65,
          transform: [{ translateX: (1 - p) * 44 }, { scaleX: 1 + (1 - Math.abs(p - 0.5) * 2) * 0.35 }],
        };
      case 'flashWhite':
        return { opacity: p > 0.5 ? 1 : 0 };
      case 'cube3d':
        return {
          opacity: p >= 0.45 ? 1 : 0,
          transform: [{ scaleX: Math.max(0.1, Math.abs(p * 2 - 1)) }],
        };
      case 'none':
      default:
        return { opacity: 0 };
    }
  });

  const flashStyle = useAnimatedStyle(() => {
    const peak = 1 - Math.abs(progress.value - 0.5) * 2;
    return { opacity: type === 'flashWhite' ? peak * 0.9 : 0 };
  });

  return (
    <View style={[styles.miniStage, active && styles.miniStageActive]}>
      {/* Frame A */}
      <View style={styles.transFrameA}>
        <Text style={styles.transLetter}>A</Text>
      </View>

      {/* Animated Frame B */}
      {type === 'none' ? (
        <View style={styles.transCutHalf}>
          <Text style={styles.transLetter}>B</Text>
        </View>
      ) : (
        <Animated.View style={[styles.transFrameB, frameBStyle]}>
          <Text style={styles.transLetter}>B</Text>
        </Animated.View>
      )}

      {/* Flash peak */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.flashWhite, flashStyle]}
      />
    </View>
  );
});

/**
 * Miniature animated demonstration for Entrance, Exit, and Looping animations.
 */
export const MiniAnimationThumb = React.memo(function MiniAnimationThumbImpl({
  kind,
  preset,
  active,
}: {
  kind: 'entrance' | 'exit' | 'loop';
  preset: string;
  active: boolean;
}) {
  const phase = useSharedValue(0);

  useEffect(() => {
    if (preset === 'none') {
      phase.value = 0.5;
      return;
    }
    phase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [phase, preset]);

  const boxAnimStyle = useAnimatedStyle(() => {
    const p = phase.value;
    if (preset === 'none') {
      return { opacity: 1, transform: [{ scale: 1 }] };
    }
    if (preset === 'Fade In') {
      return { opacity: 0.15 + p * 0.85 };
    }
    if (preset === 'Fade Out') {
      return { opacity: 1 - p * 0.85 };
    }
    if (preset === 'Slide Up') {
      return { opacity: 0.25 + p * 0.75, transform: [{ translateY: (1 - p) * 14 }] };
    }
    if (preset === 'Slide Down') {
      return { opacity: 1 - p * 0.7, transform: [{ translateY: p * 14 }] };
    }
    if (preset === 'Zoom In' || preset === 'Pop') {
      return { transform: [{ scale: 0.55 + p * 0.5 }] };
    }
    if (preset === 'Zoom Out' || preset === 'Shrink') {
      return { transform: [{ scale: 1.05 - p * 0.5 }] };
    }
    if (preset === 'Pulse') {
      return { transform: [{ scale: 0.85 + p * 0.25 }] };
    }
    if (preset === 'Float') {
      return { transform: [{ translateY: (p - 0.5) * 10 }] };
    }
    if (preset === 'Gentle Spin') {
      return { transform: [{ rotate: `${Math.round(p * 180)}deg` }] };
    }
    if (preset === 'Sway') {
      return { transform: [{ rotate: `${Math.round((p - 0.5) * 28)}deg` }] };
    }
    return { opacity: 1 };
  });

  const toneStyle =
    kind === 'loop'
      ? styles.animCardOchre
      : kind === 'exit'
        ? styles.animCardMuted
        : styles.animCardPrimary;

  return (
    <View style={[styles.miniStage, active && styles.miniStageActive]}>
      <Animated.View style={[styles.animMiniCard, toneStyle, boxAnimStyle]}>
        <View style={styles.animMiniDot} />
      </Animated.View>
    </View>
  );
});

/**
 * Vector SVG graphic sticker with live Reanimated looping motion preview.
 */
export const SvgStickerGraphic = React.memo(function SvgStickerGraphicImpl({
  kind,
  motion,
}: {
  kind: 'rec' | 'hdr' | 'star' | 'live' | 'bolt' | 'spin';
  motion: StickerMotion;
}) {
  const phase = useSharedValue(0);

  useEffect(() => {
    if (motion === 'none') {
      phase.value = 0;
      return;
    }
    phase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 750, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [motion, phase]);

  const animStyle = useAnimatedStyle(() => {
    const p = phase.value;
    if (motion === 'pulse') {
      return { transform: [{ scale: 0.88 + p * 0.2 }] };
    }
    if (motion === 'bounce') {
      return { transform: [{ translateY: -p * 5 }] };
    }
    if (motion === 'float') {
      return { transform: [{ translateY: (p - 0.5) * 6 }] };
    }
    if (motion === 'spin') {
      return { transform: [{ rotate: `${Math.round(p * 180)}deg` }] };
    }
    return {};
  });

  return (
    <Animated.View style={[styles.svgStickerWrap, animStyle]}>
      <Svg width={30} height={30} viewBox="0 0 32 32">
        {kind === 'rec' ? (
          <>
            <Circle cx={16} cy={16} r={12} fill="#BA1A1A" fillOpacity={0.22} />
            <Circle cx={16} cy={16} r={7} fill="#EF4444" />
          </>
        ) : null}
        {kind === 'hdr' ? (
          <>
            <Rect x={3} y={7} width={26} height={18} rx={5} fill="#005C55" />
            <Polygon points="14,12 21,16 14,20" fill="#A3FAEF" />
          </>
        ) : null}
        {kind === 'star' ? (
          <Polygon
            points="16,3 19.8,11.6 29,12.5 22,18.7 24.2,28 16,23.2 7.8,28 10,18.7 3,12.5 12.2,11.6"
            fill="#D97706"
          />
        ) : null}
        {kind === 'live' ? (
          <>
            <Circle cx={16} cy={16} r={4.5} fill="#0F766E" />
            <Path
              d="M9.5 10.5 A9 9 0 0 0 9.5 21.5 M22.5 10.5 A9 9 0 0 1 22.5 21.5"
              stroke="#0F766E"
              strokeWidth={2.4}
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : null}
        {kind === 'bolt' ? (
          <Polygon points="18,3 8,17 16,17 14,29 24,15 16,15" fill="#F59E0B" />
        ) : null}
        {kind === 'spin' ? (
          <>
            <Circle
              cx={16}
              cy={16}
              r={10}
              stroke="#005C55"
              strokeWidth={2.4}
              strokeDasharray="6 4"
              fill="none"
            />
            <Polygon points="16,9 18,14 23,16 18,18 16,23 14,18 9,16 14,14" fill="#D97706" />
          </>
        ) : null}
      </Svg>
    </Animated.View>
  );
});

/**
 * Graphical SVG diagram showing each Clip Mask shape clearly.
 */
export const SvgMaskThumb = React.memo(function SvgMaskThumbImpl({
  shape,
  active,
}: {
  shape: MaskShape;
  active: boolean;
}) {
  const stroke = active ? colors.primary : colors.textSecondary;
  const fill = active ? colors.secondaryContainer : colors.surfaceContainer;

  return (
    <Svg width={28} height={24} viewBox="0 0 28 24">
      {shape === 'none' ? (
        <>
          <Rect
            x={3}
            y={3}
            width={22}
            height={18}
            rx={3}
            stroke={stroke}
            strokeWidth={1.6}
            strokeDasharray="3 2"
            fill="none"
          />
          <Line x1={5} y1={19} x2={23} y2={5} stroke={stroke} strokeWidth={1.6} />
        </>
      ) : null}
      {shape === 'circle' ? (
        <Circle cx={14} cy={12} r={8.5} fill={fill} stroke={stroke} strokeWidth={1.8} />
      ) : null}
      {shape === 'rounded' ? (
        <Rect x={4} y={4} width={20} height={16} rx={6} fill={fill} stroke={stroke} strokeWidth={1.8} />
      ) : null}
      {shape === 'rectangle' ? (
        <Rect x={4} y={4} width={20} height={16} rx={1.5} fill={fill} stroke={stroke} strokeWidth={1.8} />
      ) : null}
      {shape === 'split' ? (
        <>
          <Rect x={3} y={4} width={11} height={16} rx={1.5} fill={fill} stroke={stroke} strokeWidth={1.6} />
          <Line x1={14} y1={2} x2={14} y2={22} stroke={colors.ochre} strokeWidth={1.8} />
        </>
      ) : null}
      {shape === 'filmstrip' ? (
        <>
          <Rect x={3} y={3} width={22} height={18} rx={2} fill="none" stroke={stroke} strokeWidth={1.2} />
          <Rect x={3} y={7} width={22} height={10} fill={fill} stroke={stroke} strokeWidth={1.6} />
        </>
      ) : null}
    </Svg>
  );
});

/**
 * Miniature 9:16 frame diagram displaying a Picture-in-Picture corner/center anchor.
 */
export const SvgPipPositionThumb = React.memo(function SvgPipPositionThumbImpl({
  anchor,
  active,
}: {
  anchor: 'tl' | 'tr' | 'center' | 'bl' | 'br';
  active?: boolean;
}) {
  const pipCoords = {
    tl: { x: 4, y: 4 },
    tr: { x: 13, y: 4 },
    center: { x: 8.5, y: 11 },
    bl: { x: 4, y: 18 },
    br: { x: 13, y: 18 },
  }[anchor];

  return (
    <Svg width={24} height={30} viewBox="0 0 24 30">
      <Rect
        x={2}
        y={2}
        width={20}
        height={26}
        rx={3}
        fill={active ? colors.secondaryContainer : colors.surfaceContainer}
        stroke={active ? colors.primary : colors.border}
        strokeWidth={1.4}
      />
      <Rect
        x={pipCoords.x}
        y={pipCoords.y}
        width={7}
        height={8}
        rx={1.5}
        fill={active ? colors.primary : colors.ochre}
      />
    </Svg>
  );
});

/**
 * Crisp SVG alignment bar diagram (Left / Center / Right).
 */
export const SvgAlignThumb = React.memo(function SvgAlignThumbImpl({
  align,
  active,
}: {
  align: 'left' | 'center' | 'right';
  active: boolean;
}) {
  const stroke = active ? colors.onSecondaryContainer : colors.textPrimary;
  const x2 = align === 'left' ? 4 : align === 'center' ? 7 : 10;
  const x3 = align === 'left' ? 4 : align === 'center' ? 5.5 : 7;
  return (
    <Svg width={22} height={18} viewBox="0 0 22 18">
      <Line x1={4} y1={4} x2={18} y2={4} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
      <Line x1={x2} y1={9} x2={x2 + 8} y2={9} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
      <Line x1={x3} y1={14} x2={x3 + 11} y2={14} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  miniStage: {
    width: 54,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#191C1B',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  miniStageActive: {
    borderWidth: 1.5,
    borderColor: colors.ochre,
  },
  transFrameA: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0F4C46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transFrameB: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transCutHalf: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '50%',
    backgroundColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transLetter: {
    ...typography.mono,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  flashWhite: {
    backgroundColor: '#FFFFFF',
  },
  animMiniCard: {
    width: 24,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animCardPrimary: {
    backgroundColor: '#0F766E',
  },
  animCardOchre: {
    backgroundColor: '#D97706',
  },
  animCardMuted: {
    backgroundColor: '#466460',
  },
  animMiniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  svgStickerWrap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
