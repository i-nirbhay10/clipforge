import { ViewStyle } from 'react-native';

export const spacing = {
  xxs: 4,
  xs: 4,
  sm: 8,
  compact: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  pageMargin: 16,
} as const;

export const radii = {
  xs: 6,
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 9999,
} as const;

/**
 * Editorial soft ambient elevation:
 * 0 8px 24px -4px rgba(25, 28, 27, 0.08)
 */
export const shadows = {
  card: {
    shadowColor: '#191C1B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  } satisfies ViewStyle,
  elevated: {
    shadowColor: '#191C1B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  } satisfies ViewStyle,
  floating: {
    shadowColor: '#191C1B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  } satisfies ViewStyle,
} as const;
