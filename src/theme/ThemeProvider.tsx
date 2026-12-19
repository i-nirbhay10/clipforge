import React, { createContext, useContext, useMemo } from 'react';
import { DarkTheme, DefaultTheme, Theme } from '@react-navigation/native';
import {
  darkColors,
  darkGradients,
  lightColors,
  lightGradients,
  StudioGradientMap,
  ThemeColorPalette,
} from './colors';
import type { AppThemeMode } from '../store/slices/settingsSlice';

export interface AppThemeContextValue {
  mode: AppThemeMode;
  isDark: boolean;
  colors: ThemeColorPalette;
  gradients: StudioGradientMap;
  navigationTheme: Theme;
}

export function buildNavigationTheme(mode: AppThemeMode): Theme {
  const palette = mode === 'dark' ? darkColors : lightColors;
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: mode === 'dark',
    colors: {
      ...base.colors,
      primary: palette.primary,
      background: palette.background,
      card: palette.cardBackground,
      text: palette.textPrimary,
      border: palette.border,
      notification: palette.ochre,
    },
  };
}

const DEFAULT_CONTEXT: AppThemeContextValue = {
  mode: 'light',
  isDark: false,
  colors: lightColors,
  gradients: lightGradients,
  navigationTheme: buildNavigationTheme('light'),
};

const AppThemeContext = createContext<AppThemeContextValue>(DEFAULT_CONTEXT);

export function AppThemeProvider({
  mode,
  children,
}: {
  mode: AppThemeMode;
  children: React.ReactNode;
}) {
  const value = useMemo<AppThemeContextValue>(() => {
    const isDark = mode === 'dark';
    return {
      mode,
      isDark,
      colors: isDark ? darkColors : lightColors,
      gradients: isDark ? darkGradients : lightGradients,
      navigationTheme: buildNavigationTheme(mode),
    };
  }, [mode]);

  return (
    <AppThemeContext.Provider value={value}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  return useContext(AppThemeContext);
}
