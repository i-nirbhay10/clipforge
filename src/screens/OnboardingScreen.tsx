import React, { useCallback, useContext, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReactReduxContext } from 'react-redux';
import {
  AppIcon,
  CliporaLogo,
  GradientButton,
  StudioGradient,
} from '../components';
import {
  ONBOARDING_SLIDES,
  OnboardingArtwork,
  OnboardingSlideItem,
  PaginationDots,
} from '../features/onboarding';
import { RootStackScreenProps } from '../navigation/types';
import { store as appStore } from '../store';
import { setOnboardingCompleted } from '../store/slices/settingsSlice';
import { colors, radii, shadows, spacing, typography } from '../theme';
import { triggerHapticImpact, triggerHapticSelection } from '../utils';

type Props = RootStackScreenProps<'Onboarding'>;

const BG_GRADIENT = ['#F8FAF7', '#F2F6F3', '#E7EFEA'] as const;

export function OnboardingScreen({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const reduxContext = useContext(ReactReduxContext);
  const activeStore = reduxContext?.store ?? appStore;
  const listRef = useRef<FlatList<OnboardingSlideItem>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollProgress = useSharedValue(0);

  const isFirstSlide = activeIndex === 0;
  const isLastSlide = activeIndex === ONBOARDING_SLIDES.length - 1;
  const artworkSize = Math.min(width * 0.68, height * 0.34, 256);

  const handleFinish = useCallback(() => {
    triggerHapticImpact();
    activeStore.dispatch(setOnboardingCompleted(true));
    navigation.replace('Home');
  }, [activeStore, navigation]);

  const scrollToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(ONBOARDING_SLIDES.length - 1, index));
      triggerHapticSelection();
      listRef.current?.scrollToOffset({
        offset: clamped * width,
        animated: true,
      });
      setActiveIndex(clamped);
      scrollProgress.value = clamped;
    },
    [scrollProgress, width],
  );

  const handlePrimaryAction = useCallback(() => {
    if (isLastSlide) {
      handleFinish();
      return;
    }
    scrollToSlide(activeIndex + 1);
  }, [activeIndex, handleFinish, isLastSlide, scrollToSlide]);

  const handleBackSlide = useCallback(() => {
    if (!isFirstSlide) {
      scrollToSlide(activeIndex - 1);
    }
  }, [activeIndex, isFirstSlide, scrollToSlide]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) {
        return;
      }
      const nextProgress = event.nativeEvent.contentOffset.x / width;
      scrollProgress.value = nextProgress;
      const rounded = Math.round(nextProgress);
      if (
        rounded !== activeIndex &&
        rounded >= 0 &&
        rounded < ONBOARDING_SLIDES.length
      ) {
        setActiveIndex(rounded);
      }
    },
    [activeIndex, scrollProgress, width],
  );

  const renderSlide = ({ item }: { item: OnboardingSlideItem }) => (
    <View style={[styles.slide, { width }]}>
      <View style={styles.visualStage}>
        <OnboardingArtwork variant={item.visual} size={artworkSize} />
      </View>

      <View style={styles.copyBlock}>
        <View style={styles.eyebrowPill}>
          <View style={styles.eyebrowDot} />
          <Text style={styles.eyebrowText}>{item.eyebrow}</Text>
        </View>
        <Text style={styles.heading}>{item.heading}</Text>
        <Text style={styles.description}>{item.description}</Text>

        {/* Tactile feature highlight pills */}
        <View style={styles.highlightsRow}>
          {item.highlights.map(chip => (
            <View key={chip.label} style={styles.highlightChip}>
              <AppIcon name={chip.icon} size={11.5} color={colors.primary} />
              <Text style={styles.highlightText}>{chip.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  const activeSlide = ONBOARDING_SLIDES[activeIndex] ?? ONBOARDING_SLIDES[0]!;

  return (
    <View style={styles.root}>
      <StudioGradient colors={BG_GRADIENT} direction="vertical" />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Top bar: Clipforge emblem + step counter + Skip */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <CliporaLogo size={30} showAmbientGlow={false} />
            <View>
              <Text style={styles.brandLabel}>Clipforge</Text>
              <Text style={styles.stepCounter}>
                {activeSlide.stepNumber} / 0{ONBOARDING_SLIDES.length}
              </Text>
            </View>
          </View>

          {!isLastSlide ? (
            <Pressable
              testID="onboarding-skip-button"
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding"
              hitSlop={8}
              onPress={handleFinish}
              style={({ pressed }) => [
                styles.skipButton,
                pressed && styles.skipButtonPressed,
              ]}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          ) : (
            <View style={styles.readyPill}>
              <View style={styles.readyDot} />
              <Text style={styles.readyPillText}>Ready</Text>
            </View>
          )}
        </View>

        {/* Paged 3-slide carousel */}
        <FlatList
          ref={listRef}
          testID="onboarding-pager"
          data={ONBOARDING_SLIDES}
          keyExtractor={item => item.id}
          renderItem={renderSlide}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={handleScroll}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
        />

        {/* Elevated Studio Footer Dock: pagination + Back + Continue / Get Started */}
        <View style={styles.footerWrap}>
          <View style={styles.footerCard}>
            <PaginationDots
              count={ONBOARDING_SLIDES.length}
              activeIndex={activeIndex}
              progress={scrollProgress}
              onSelectIndex={scrollToSlide}
            />

            <View style={styles.ctaRow}>
              {!isFirstSlide ? (
                <Pressable
                  testID="onboarding-back-button"
                  accessibilityRole="button"
                  accessibilityLabel="Previous slide"
                  onPress={handleBackSlide}
                  style={({ pressed }) => [
                    styles.backBtn,
                    pressed && styles.backBtnPressed,
                  ]}>
                  <AppIcon
                    name="chevronLeft"
                    size={18}
                    color={colors.textPrimary}
                  />
                </Pressable>
              ) : null}

              <GradientButton
                testID={
                  isLastSlide
                    ? 'onboarding-get-started-button'
                    : 'onboarding-continue-button'
                }
                label={isLastSlide ? 'Get Started' : 'Continue'}
                onPress={handlePrimaryAction}
                style={styles.ctaButton}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandLabel: {
    ...typography.subheading,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.textPrimary,
  },
  stepCounter: {
    ...typography.mono,
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  skipButtonPressed: {
    backgroundColor: colors.surfaceContainer,
  },
  skipText: {
    ...typography.bodyMedium,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  readyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  readyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  readyPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.onSecondaryContainer,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  visualStage: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    maxHeight: 288,
  },
  copyBlock: {
    width: '100%',
    alignItems: 'center',
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    marginBottom: spacing.sm,
    ...shadows.card,
  },
  eyebrowDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 2.75,
    backgroundColor: colors.ochre,
  },
  eyebrowText: {
    ...typography.overline,
    fontSize: 9,
    letterSpacing: 1.4,
    color: colors.primary,
  },
  heading: {
    ...typography.display,
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.textPrimary,
    textAlign: 'center',
    maxWidth: 310,
  },
  description: {
    ...typography.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs + 2,
    maxWidth: 300,
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
    marginTop: spacing.md,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  highlightText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  footerWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  footerCard: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.compact,
    paddingBottom: spacing.compact,
    borderRadius: radii.xl,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: spacing.compact,
    ...shadows.elevated,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPressed: {
    backgroundColor: colors.surfaceContainer,
  },
  ctaButton: {
    flex: 1,
  },
});
