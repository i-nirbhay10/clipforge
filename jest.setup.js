import 'react-native-gesture-handler/jestSetup';
import 'react-native-gesture-handler/jest-setup/disableRootViewCheck.js';

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn, ...args) => fn(...args),
  runOnJS: fn => fn,
  runOnUI: fn => fn,
}));

jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { FlatList } = require('react-native');
  return {
    FlashList: React.forwardRef((props, ref) =>
      React.createElement(FlatList, { ...props, ref }),
    ),
  };
});

jest.mock('react-native-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, ...props }) => React.createElement(View, props, children),
  };
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockSvg = ({ children, ...props }) =>
    React.createElement(View, props, children);
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    Defs: MockSvg,
    LinearGradient: MockSvg,
    RadialGradient: MockSvg,
    Stop: MockSvg,
    Path: MockSvg,
    Rect: MockSvg,
    Circle: MockSvg,
    Line: MockSvg,
    Polyline: MockSvg,
    Polygon: MockSvg,
    G: MockSvg,
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') {
          return true;
        }
        return ({ size, color, ...rest }) =>
          React.createElement(View, {
            accessibilityLabel: String(prop),
            style: { width: size, height: size, borderColor: color },
            ...rest,
          });
      },
    },
  );
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Pressable, Text } = require('react-native');
  return {
    __esModule: true,
    default: {
      View,
      Text,
      createAnimatedComponent: Component => Component,
    },
    View,
    Text,
    Pressable,
    Easing: {
      linear: jest.fn(),
      sin: jest.fn(),
      quad: jest.fn(),
      cubic: jest.fn(),
      out: fn => fn,
      inOut: fn => fn,
      back: () => jest.fn(),
    },
    useSharedValue: initial => ({ value: initial }),
    useAnimatedStyle: updater => updater(),
    useEvent: jest.fn(() => jest.fn()),
    useHandler: jest.fn(() => ({ context: {}, doDependenciesDiffer: false })),
    cancelAnimation: jest.fn(),
    withTiming: value => value,
    withSpring: value => value,
    withDelay: (_delay, value) => value,
    withRepeat: value => value,
    withSequence: (...values) => values[values.length - 1],
    interpolateColor: (_val, _input, output) => output[0],
  };
});

jest.mock('react-native-screens', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    enableScreens: jest.fn(),
    compatibilityFlags: {},
    featureFlags: {},
    Screen: View,
    ScreenContainer: View,
    ScreenStack: View,
    ScreenStackHeaderConfig: View,
    ScreenStackHeaderCenterView: View,
    ScreenStackHeaderLeftView: View,
    ScreenStackHeaderRightView: View,
    ScreenStackHeaderBackButtonImage: View,
    ScreenStackHeaderSearchBarView: View,
    ScreenStackItem: View,
    FullWindowOverlay: ({ children }) => React.createElement(View, null, children),
    NativeScreen: View,
    NativeScreenContainer: View,
    NativeScreenNavigationContainer: View,
    SearchBar: View,
    useTransitionProgress: () => ({ progress: { value: 0 } }),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const SafeAreaContext = React.createContext(inset);
  return {
    SafeAreaProvider: ({ children }) =>
      React.createElement(
        SafeAreaContext.Provider,
        { value: inset },
        React.createElement(View, null, children),
      ),
    SafeAreaView: ({ children, style }) =>
      React.createElement(View, { style }, children),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
    SafeAreaInsetsContext: SafeAreaContext,
    initialWindowMetrics: { insets: inset, frame },
  };
});
