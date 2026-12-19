import {
  colors,
  darkColors,
  darkGradients,
  lightColors,
  lightGradients,
  type StudioGradientMap,
  type StudioGradientPreset,
  type ThemeColorPalette,
} from './colors';
import { radii, shadows, spacing } from './spacing';
import {
  AppThemeProvider,
  buildNavigationTheme,
  useAppTheme,
} from './ThemeProvider';
import { typography } from './typography';

export const theme = {
  colors,
  spacing,
  radii,
  shadows,
  typography,
} as const;

export type AppTheme = typeof theme;

export const clipForgeNavigationTheme = buildNavigationTheme('light');

export {
  AppThemeProvider,
  buildNavigationTheme,
  colors,
  darkColors,
  darkGradients,
  lightColors,
  lightGradients,
  radii,
  shadows,
  spacing,
  typography,
  useAppTheme,
  type StudioGradientMap,
  type StudioGradientPreset,
  type ThemeColorPalette,
};
