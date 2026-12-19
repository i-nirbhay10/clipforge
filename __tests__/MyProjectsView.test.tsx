import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { HomeScreen } from '../src/screens/HomeScreen';
import {
  createProject,
  markProjectExported,
  projectsReducer,
} from '../src/store/slices/projectsSlice';

describe('Clipora My Projects Screen', () => {
  it('supports search, grid/list toggle, draft/exported filtering, sorting, and create new project', async () => {
    const store = configureStore({
      reducer: { projects: projectsReducer },
    });

    const alpha = store.dispatch(
      createProject({ name: 'Alpha Travel', aspectRatio: '16:9' }),
    );
    const zebra = store.dispatch(
      createProject({ name: 'Zebra Reel', aspectRatio: '9:16' }),
    );
    store.dispatch(markProjectExported({ projectId: alpha.payload.id }));

    const navigation = { navigate: jest.fn(), replace: jest.fn() } as never;
    const route = { key: 'Home-Projects', name: 'Home' } as never;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <HomeScreen navigation={navigation} route={route} />
        </Provider>,
      );
    });

    const root = tree!.root;

    // Open full My Projects management view via Search / Drafts count from Project Home
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'header-search-button' }).props.onPress();
    });

    expect(root.findByProps({ testID: 'my-projects-heading' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-search-input' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-view-list' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-view-grid' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-sort-recent' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-sort-oldest' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-sort-name' })).toBeDefined();
    expect(root.findByProps({ testID: 'projects-create-new-button' })).toBeDefined();

    // Toggle to Grid View and sort by Name
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'projects-view-grid' }).props.onPress();
      root.findByProps({ testID: 'projects-sort-name' }).props.onPress();
    });

    // Filter to Exported -> only Alpha Travel remains visible
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'projects-status-exported' }).props.onPress();
    });
    expect(
      root.findByProps({ testID: `project-card-${alpha.payload.id}` }),
    ).toBeDefined();
    expect(
      root.findAllByProps({ testID: `project-card-${zebra.payload.id}` }),
    ).toHaveLength(0);

    // Search filter works across All projects
    await ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'projects-status-all' }).props.onPress();
      root
        .findByProps({ testID: 'projects-search-input' })
        .props.onChangeText('Zebra');
    });
    expect(
      root.findByProps({ testID: `project-card-${zebra.payload.id}` }),
    ).toBeDefined();
    expect(
      root.findAllByProps({ testID: `project-card-${alpha.payload.id}` }),
    ).toHaveLength(0);

    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  });
});
