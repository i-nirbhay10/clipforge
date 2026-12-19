/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test(
  'renders ClipForge Home Screen',
  async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(<App />);
    });
    expect(tree).toBeDefined();
    await ReactTestRenderer.act(() => {
      tree?.unmount();
    });
  },
  15_000,
);
