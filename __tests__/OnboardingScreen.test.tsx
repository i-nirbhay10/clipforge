import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import { SplashScreen } from '../src/screens/SplashScreen';
import { ONBOARDING_SLIDES } from '../src/features/onboarding';
import { store as appStore } from '../src/store';
import { projectsReducer } from '../src/store/slices/projectsSlice';
import {
  setOnboardingCompleted,
  settingsReducer,
} from '../src/store/slices/settingsSlice';

describe('Clipora Splash & Onboarding', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    appStore.dispatch(setOnboardingCompleted(false));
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

  it('navigates directly from SplashScreen to Home on subsequent launches once onboarding is completed', async () => {
    const testStore = configureStore({
      reducer: {
        projects: projectsReducer,
        settings: settingsReducer,
      },
    });

    // Complete onboarding -> persists hasCompletedOnboarding = true
    const onboardingReplace = jest.fn();
    let onboardingTree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      onboardingTree = ReactTestRenderer.create(
        <Provider store={testStore}>
          <OnboardingScreen
            navigation={{ replace: onboardingReplace } as never}
            route={{ key: 'Onboarding-3', name: 'Onboarding' } as never}
          />
        </Provider>,
      );
    });
    await ReactTestRenderer.act(() => {
      onboardingTree!.root
        .findByProps({ testID: 'onboarding-skip-button' })
        .props.onPress();
    });
    expect(onboardingReplace).toHaveBeenCalledWith('Home');
    expect(testStore.getState().settings.hasCompletedOnboarding).toBe(true);
    await ReactTestRenderer.act(() => {
      onboardingTree?.unmount();
    });

    // Subsequent app launch: SplashScreen routes straight to Home, skipping Onboarding
    const splashReplace = jest.fn();
    let splashTree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      splashTree = ReactTestRenderer.create(
        <Provider store={testStore}>
          <SplashScreen
            navigation={{ replace: splashReplace } as never}
            route={{ key: 'Splash-2', name: 'Splash' } as never}
          />
        </Provider>,
      );
    });
    await ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(2500);
    });
    expect(splashReplace).toHaveBeenCalledWith('Home');
    await ReactTestRenderer.act(() => {
      splashTree?.unmount();
    });
  });
});
