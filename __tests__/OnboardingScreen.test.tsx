import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import { SplashScreen } from '../src/screens/SplashScreen';
import { ONBOARDING_SLIDES } from '../src/features/onboarding';

describe('Clipora Splash & Onboarding', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('auto-navigates from SplashScreen to Onboarding', async () => {
    const replace = jest.fn();
    const navigation = { replace } as never;
    const route = { key: 'Splash-1', name: 'Splash' } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <SplashScreen navigation={navigation} route={route} />,
      );
    });

    await ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(2500);
    });

    expect(replace).toHaveBeenCalledWith('Onboarding');

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('advances across all 3 onboarding slides and completes with Get Started', async () => {
    expect(ONBOARDING_SLIDES).toHaveLength(3);
    expect(ONBOARDING_SLIDES[0]?.heading).toBe(
      'Create amazing videos effortlessly.',
    );
    expect(ONBOARDING_SLIDES[1]?.heading).toBe(
      'Professional editing tools at your fingertips.',
    );
    expect(ONBOARDING_SLIDES[2]?.heading).toBe(
      'Share your creativity with the world.',
    );

    const replace = jest.fn();
    const navigation = { replace } as never;
    const route = { key: 'Onboarding-1', name: 'Onboarding' } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <OnboardingScreen navigation={navigation} route={route} />,
      );
    });

    const root = tree!.root;
    // Slide 1 -> Continue -> Slide 2
    const continueBtn1 = root.findByProps({
      testID: 'onboarding-continue-button',
    });
    await ReactTestRenderer.act(() => {
      continueBtn1.props.onPress();
    });

    // Slide 2 -> Continue -> Slide 3
    const continueBtn2 = root.findByProps({
      testID: 'onboarding-continue-button',
    });
    await ReactTestRenderer.act(() => {
      continueBtn2.props.onPress();
    });

    // Slide 3 -> Get Started -> Home
    const getStartedBtn = root.findByProps({
      testID: 'onboarding-get-started-button',
    });
    await ReactTestRenderer.act(() => {
      getStartedBtn.props.onPress();
    });

    expect(replace).toHaveBeenCalledWith('Home');

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });

  it('allows skipping onboarding directly to Home', async () => {
    const replace = jest.fn();
    const navigation = { replace } as never;
    const route = { key: 'Onboarding-2', name: 'Onboarding' } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <OnboardingScreen navigation={navigation} route={route} />,
      );
    });

    const skipBtn = tree!.root.findByProps({
      testID: 'onboarding-skip-button',
    });
    await ReactTestRenderer.act(() => {
      skipBtn.props.onPress();
    });

    expect(replace).toHaveBeenCalledWith('Home');

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
