import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { HomeScreen } from '../src/screens/HomeScreen';
import { projectsReducer } from '../src/store/slices/projectsSlice';

function createTestStore() {
  return configureStore({
    reducer: {
      projects: projectsReducer,
    },
  });
}

describe('Clipforge Stitch Project Home', () => {
  it('renders Stitch header, Start a fresh cut launcher, Recent projects, Starter templates, and floating 4-tab dock', async () => {
    const store = createTestStore();
    const navigate = jest.fn();
    const replace = jest.fn();
    const navigation = { navigate, replace } as never;
    const route = { key: 'Home-1', name: 'Home' } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <HomeScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;
    expect(root.findByProps({ testID: 'header-search-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'header-notifications-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'new-project-cta' })).toBeDefined();
    expect(root.findByProps({ testID: 'import-video-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'create-from-photos-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'hero-voiceover-button' })).toBeDefined();
    expect(root.findByProps({ testID: 'recent-projects-section' })).toBeDefined();
    expect(root.findByProps({ testID: 'home-templates-strip' })).toBeDefined();
    expect(root.findByProps({ testID: 'starter-chip-Reels' })).toBeDefined();

    // Floating 4-tab Stitch navigation: Projects (home), Templates, Audio, Profile
    expect(root.findByProps({ testID: 'bottom-tab-home' })).toBeDefined();
    expect(root.findByProps({ testID: 'bottom-tab-templates' })).toBeDefined();
    expect(root.findByProps({ testID: 'bottom-tab-audio' })).toBeDefined();
    expect(root.findByProps({ testID: 'bottom-tab-profile' })).toBeDefined();

    // Switch to Templates tab and apply a template with 1 tap
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'bottom-tab-templates' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'templates-tab-view' })).toBeDefined();
    await ReactTestRenderer.act(async () => {
      root.findByProps({ testID: 'use-template-tpl_editorial_reel' }).props.onPress();
    });
    expect(store.getState().projects.items).toHaveLength(1);
    expect(navigate).toHaveBeenCalledWith(
      'Editor',
      expect.objectContaining({ projectId: expect.any(String) }),
    );

    // Switch to Audio discovery tab cleanly
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'bottom-tab-audio' }).props.onPress();
    });
    expect(root.findByProps({ testID: 'audio-discovery-tab-view' })).toBeDefined();

    // Switch back to Project Home and tap Quick Trim (Import Video)
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'bottom-tab-home' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'import-video-button' }).props.onPress();
    });
    expect(navigate).toHaveBeenCalledWith('MediaPicker', {
      mode: 'createProject',
      initialTab: 'videos',
    });

    // Switch to Profile tab and replay onboarding
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'bottom-tab-profile' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'replay-onboarding-button' }).props.onPress();
    });
    expect(replace).toHaveBeenCalledWith('Onboarding');

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
