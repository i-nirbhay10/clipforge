import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { ProfileTabView } from '../src/features/dashboard/components/ProfileTabView';
import { projectsReducer } from '../src/store/slices/projectsSlice';
import { settingsReducer } from '../src/store/slices/settingsSlice';

describe('Clipora Profile & Settings Screen', () => {
  it('renders all sections and updates profile and preferences in Redux', async () => {
    const store = configureStore({
      reducer: {
        projects: projectsReducer,
        settings: settingsReducer,
      },
    });

    const onReplayOnboarding = jest.fn();

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <ProfileTabView
            projectCount={4}
            draftCount={3}
            exportedCount={1}
            onReplayOnboarding={onReplayOnboarding}
          />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Profile Section
    expect(root.findByProps({ testID: 'profile-avatar-initials' })).toBeDefined();
    expect(root.findByProps({ testID: 'profile-username' })).toBeDefined();
    expect(root.findByProps({ testID: 'profile-email' })).toBeDefined();
    expect(root.findByProps({ testID: 'edit-profile-button' })).toBeDefined();

    // Account Settings
    expect(root.findByProps({ testID: 'settings-manage-subscription' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-cloud-storage' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-download-history' })).toBeDefined();

    // Preferences
    expect(root.findByProps({ testID: 'settings-theme-toggle' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-default-resolution' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-default-fps' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-autosave-toggle' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-language' })).toBeDefined();

    // Support
    expect(root.findByProps({ testID: 'settings-help-center' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-send-feedback' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-privacy-policy' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-terms' })).toBeDefined();
    expect(root.findByProps({ testID: 'settings-about-app' })).toBeDefined();

    // Edit Profile updates Redux username & email
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'edit-profile-button' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root
        .findByProps({ testID: 'edit-profile-username-input' })
        .props.onChangeText('Nirbhay Films');
      root
        .findByProps({ testID: 'edit-profile-email-input' })
        .props.onChangeText('nirbhay@clipora.app');
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'save-profile-button' }).props.onPress();
    });

    expect(store.getState().settings.profile.username).toBe('Nirbhay Films');
    expect(store.getState().settings.profile.email).toBe('nirbhay@clipora.app');
    expect(
      root.findByProps({ testID: 'profile-avatar-initials' }).props.children,
    ).toBe('NF');

    // Toggle Theme to light & change default export resolution to 4K
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'settings-theme-toggle' }).props.onToggle(false);
    });
    expect(store.getState().settings.preferences.themeMode).toBe('light');

    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'settings-default-resolution' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'picker-option-4K' }).props.onPress();
    });
    expect(
      store.getState().settings.preferences.defaultExportResolution,
    ).toBe('4K');

    // Change language to Japanese
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'settings-language' }).props.onPress();
    });
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'picker-option-Japanese' }).props.onPress();
    });
    expect(store.getState().settings.preferences.language).toBe('Japanese');

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
