import { Platform, TextStyle } from 'react-native';

/**
 * Clipforge Editorial Typography System
 * - Geometric display/headings (Sora-inspired crisp proportions)
 * - Clean UI sans (Public Sans-inspired balanced legibility)
 * - Tabular monospace (Roboto Mono / monospace) for timecodes & clip durations
 */
const FONT_DISPLAY = Platform.select({
  android: 'sans-serif-medium',
  ios: 'System',
  default: 'System',
});

const FONT_BODY = Platform.select({
  android: 'sans-serif',
  ios: 'System',
  default: 'System',
});

const FONT_MONO = Platform.select({
  android: 'monospace',
  ios: 'Menlo',
  default: 'monospace',
});

export const typography = {
  displayLg: {
    fontFamily: FONT_DISPLAY,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
  } satisfies TextStyle,
  display: {
    fontFamily: FONT_DISPLAY,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.4,
  } satisfies TextStyle,
  heading: {
    fontFamily: FONT_DISPLAY,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.25,
  } satisfies TextStyle,
  subheading: {
    fontFamily: FONT_DISPLAY,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.15,
  } satisfies TextStyle,
  bodyLg: {
    fontFamily: FONT_BODY,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  } satisfies TextStyle,
  body: {
    fontFamily: FONT_BODY,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  } satisfies TextStyle,
  bodyMedium: {
    fontFamily: FONT_DISPLAY,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  } satisfies TextStyle,
  caption: {
    fontFamily: FONT_DISPLAY,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  } satisfies TextStyle,
  overline: {
    fontFamily: FONT_DISPLAY,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  mono: {
    fontFamily: FONT_MONO,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,
} as const;
