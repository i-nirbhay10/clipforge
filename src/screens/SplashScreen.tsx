import React, { useCallback, useContext, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReactReduxContext } from 'react-redux';
import Svg, {
  Circle,
  Defs,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { CliporaLogo, StudioGradient } from '../components';
import {
  hasPendingStoreHydration,
  waitForStoreHydration,
} from '../database';
import { RootStackScreenProps } from '../navigation/types';
import { RootState, store as appStore } from '../store';
import { colors, radii, shadows, spacing, typography } from '../theme';

type Props = RootStackScreenProps<'Splash'>;

const SPLASH_DURATION_MS = 2300;
const LOADER_TRACK_WIDTH = 188;
const BG_GRADIENT = ['#F8FAF7', '#F2F6F3', '#E7EFEA'] as const;

export function SplashScreen({ navigation }: Props) {
  const reduxContext = useContext(ReactReduxContext);
  const activeStore = reduxContext?.store ?? appStore;
  const hasNavigatedRef = useRef(false);
  const isMountedRef = useRef(true);

  const logoScale = useSharedValue(0.84);
  const logoOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(14);
  const footerOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const ringRotation = useSharedValue(0);
  const counterRotation = useSharedValue(0);
  const loaderProgress = useSharedValue(0);

  const goToNextScreen = useCallback(() => {
    if (hasNavigatedRef.current) {
      return;
    }

    const performNavigate = () => {
      if (hasNavigatedRef.current || !isMountedRef.current) {
        return;
      }
      hasNavigatedRef.current = true;
      const state = activeStore.getState() as Partial<RootState>;
      const completed = Boolean(state.settings?.hasCompletedOnboarding);
      navigation.replace(completed ? 'Home' : 'Onboarding');
    };

    if (hasPendingStoreHydration()) {
      waitForStoreHydration().finally(performNavigate);
      return;
    }

    performNavigate();
  }, [activeStore, navigation]);

  useEffect(() => {
    isMountedRef.current = true;
    logoOpacity.value = withTiming(1, {
      duration: 540,
      easing: Easing.out(Easing.cubic),
    });
    logoScale.value = withTiming(1, {
      duration: 620,
      easing: Easing.out(Easing.cubic),
    });

    textOpacity.value = withDelay(
      200,
      withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }),
    );
    textTranslateY.value = withDelay(
      200,
      withTiming(0, { duration: 520, easing: Easing.out(Easing.cubic) }),
    );

    footerOpacity.value = withDelay(
      340,
      withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }),
    );

    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.97, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    ringRotation.value = withRepeat(
      withTiming(360, { duration: 18000, easing: Easing.linear }),
      -1,
      false,
    );

    counterRotation.value = withRepeat(
      withTiming(-360, { duration: 28000, easing: Easing.linear }),
      -1,
      false,
    );

    loaderProgress.value = withTiming(1, {
      duration: SPLASH_DURATION_MS - 220,
      easing: Easing.inOut(Easing.quad),
    });

    const timer = setTimeout(goToNextScreen, SPLASH_DURATION_MS);
    return () => {
      isMountedRef.current = false;
      clearTimeout(timer);
    };
  }, [
    counterRotation,
    footerOpacity,
    goToNextScreen,
    loaderProgress,
    logoOpacity,
    logoScale,
    pulseScale,
    ringRotation,
    textOpacity,
    textTranslateY,
  ]);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textAnimatedStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const footerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: pulseScale.value },
      { rotate: `${ringRotation.value}deg` },
    ],
  }));

  const innerRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${counterRotation.value}deg` }],
  }));

  const loaderFillStyle = useAnimatedStyle(() => ({
    width: Math.round(loaderProgress.value * LOADER_TRACK_WIDTH),
  }));

  const playheadScrubStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.round(loaderProgress.value * (LOADER_TRACK_WIDTH - 2)) },
    ],
  }));

  return (
    <Pressable
      testID="splash-screen"
      accessibilityRole="button"
      accessibilityLabel="Clipforge splash screen. Tap anywhere to continue."
      onPress={goToNextScreen}
      style={styles.root}>
      {/* Layered Daylight Editorial Backdrop */}
      <StudioGradient colors={BG_GRADIENT} direction="vertical" />

      {/* Soft Ambient Radial Studio Glow */}
      <View pointerEvents="none" style={styles.ambientGlowWrap}>
        <Svg width={360} height={360} viewBox="0 0 360 360">
          <Defs>
            <RadialGradient id="tealGlow" cx="50%" cy="46%" r="48%">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.14} />
              <Stop offset="55%" stopColor={colors.secondaryContainer} stopOpacity={0.16} />
              <Stop offset="100%" stopColor={colors.background} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ochreGlow" cx="68%" cy="32%" r="34%">
              <Stop offset="0%" stopColor={colors.ochre} stopOpacity={0.14} />
              <Stop offset="100%" stopColor={colors.background} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={360} height={360} fill="url(#tealGlow)" />
          <Rect x={0} y={0} width={360} height={360} fill="url(#ochreGlow)" />
        </Svg>
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Editorial Studio Viewfinder Header Strip */}
        <View style={styles.topFrameRow}>
          <View style={styles.cornerTopLeft} />
          <View style={styles.studioChip}>
            <View style={styles.liveDot} />
            <Text style={styles.studioChipText}>STUDIO ENGINE · 60 FPS</Text>
          </View>
          <View style={styles.cornerTopRight} />
        </View>

        {/* Optically Centered Emblem & Brand Lockup */}
        <View style={styles.centerStage}>
          <View style={styles.emblemStage}>
            <Animated.View style={[styles.orbitalRingOuter, outerRingStyle]}>
              <View style={styles.orbitalDotOchre} />
              <View style={styles.orbitalDotTeal} />
            </Animated.View>

            <Animated.View style={[styles.orbitalRingDashed, innerRingStyle]}>
              <Svg width={144} height={144} viewBox="0 0 144 144">
                <Circle
                  cx={72}
                  cy={72}
                  r={70}
                  stroke={colors.primary}
                  strokeOpacity={0.22}
                  strokeWidth={1.25}
                  strokeDasharray="6,8"
                  fill="none"
                />
              </Svg>
            </Animated.View>

            <Animated.View style={[styles.logoBlock, logoAnimatedStyle]}>
              <CliporaLogo size={88} showAmbientGlow />
            </Animated.View>
          </View>

          <Animated.View style={[styles.typographyBlock, textAnimatedStyle]}>
            <Text style={styles.brandTitle}>Clipforge</Text>
            <View style={styles.subtitleRow}>
              <View style={styles.subtitleLine} />
              <Text style={styles.brandSubtitle}>EDITORIAL VIDEO STUDIO</Text>
              <View style={styles.subtitleLine} />
            </View>
            <Text style={styles.tagline}>
              Precision multi-track editing, offline on device
            </Text>
          </Animated.View>
        </View>

        {/* Mini Timeline Scrubber Loader & Studio Footer */}
        <Animated.View style={[styles.bottomArea, footerAnimatedStyle]}>
          <View style={styles.timelineLoaderCard}>
            <View style={styles.loaderTopMeta}>
              <Text style={styles.loaderLabel}>PREPARING WORKSPACE</Text>
              <Text style={styles.loaderCode}>4K · HDR</Text>
            </View>

            <View style={styles.miniTrackStage}>
              {/* Mini stylized V1 + A1 clip lanes */}
              <View style={styles.miniClipRow}>
                <View style={styles.miniClipPrimary} />
                <View style={styles.miniClipSecondary} />
                <View style={styles.miniClipAudio} />
              </View>

              {/* Animated progress sheen + Warm Ochre NLE playhead */}
              <Animated.View style={[styles.miniProgressFill, loaderFillStyle]} />
              <Animated.View
                pointerEvents="none"
                style={[styles.miniPlayhead, playheadScrubStyle]}>
                <View style={styles.miniPlayheadCrown} />
                <View style={styles.miniPlayheadNeedle} />
              </Animated.View>
            </View>
          </View>

          <View style={styles.bottomFrameRow}>
            <View style={styles.cornerBottomLeft} />
            <Text style={styles.hintText}>Tap anywhere to skip</Text>
            <View style={styles.cornerBottomRight} />
          </View>
        </Animated.View>
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  ambientGlowWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  topFrameRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  studioChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.ochre,
  },
  studioChipText: {
    ...typography.mono,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.textSecondary,
  },
  cornerTopLeft: {
    width: 16,
    height: 16,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderColor: colors.outlineVariant,
    borderTopLeftRadius: 3,
  },
  cornerTopRight: {
    width: 16,
    height: 16,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: colors.outlineVariant,
    borderTopRightRadius: 3,
  },
  cornerBottomLeft: {
    width: 16,
    height: 16,
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
    borderColor: colors.outlineVariant,
    borderBottomLeftRadius: 3,
  },
  cornerBottomRight: {
    width: 16,
    height: 16,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: colors.outlineVariant,
    borderBottomRightRadius: 3,
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemStage: {
    width: 196,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitalRingOuter: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderRadius: 92,
    borderWidth: 1,
    borderColor: colors.border,
  },
  orbitalRingDashed: {
    position: 'absolute',
    width: 144,
    height: 144,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitalDotOchre: {
    position: 'absolute',
    top: -4.5,
    left: '50%',
    marginLeft: -4.5,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.ochre,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  orbitalDotTeal: {
    position: 'absolute',
    bottom: -3.5,
    left: '50%',
    marginLeft: -3.5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  logoBlock: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  typographyBlock: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  brandTitle: {
    ...typography.display,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: colors.textPrimary,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  subtitleLine: {
    width: 18,
    height: 1,
    backgroundColor: colors.outlineVariant,
  },
  brandSubtitle: {
    ...typography.overline,
    fontSize: 9.5,
    letterSpacing: 2.2,
    color: colors.primary,
  },
  tagline: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 10,
    textAlign: 'center',
  },
  bottomArea: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.md,
  },
  timelineLoaderCard: {
    width: LOADER_TRACK_WIDTH + 24,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 7,
    ...shadows.card,
  },
  loaderTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loaderLabel: {
    ...typography.overline,
    fontSize: 8,
    letterSpacing: 1.4,
    color: colors.textMuted,
  },
  loaderCode: {
    ...typography.mono,
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
  },
  miniTrackStage: {
    width: LOADER_TRACK_WIDTH,
    height: 18,
    borderRadius: radii.xs,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  miniClipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 3,
  },
  miniClipPrimary: {
    flex: 2.1,
    height: 8,
    borderRadius: 3,
    backgroundColor: colors.secondaryContainer,
  },
  miniClipSecondary: {
    flex: 1.4,
    height: 8,
    borderRadius: 3,
    backgroundColor: colors.trackOverlay,
  },
  miniClipAudio: {
    flex: 1.1,
    height: 8,
    borderRadius: 3,
    backgroundColor: colors.trackAudio,
    borderWidth: 0.75,
    borderColor: colors.ochreBorder,
  },
  miniProgressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 92, 85, 0.16)',
  },
  miniPlayhead: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    marginLeft: -2,
    alignItems: 'center',
  },
  miniPlayheadCrown: {
    width: 6,
    height: 4,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: colors.ochre,
  },
  miniPlayheadNeedle: {
    width: 2,
    flex: 1,
    backgroundColor: colors.ochre,
  },
  bottomFrameRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  hintText: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
  },
});
