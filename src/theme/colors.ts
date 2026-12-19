/**
 * Clipforge — Daylight-First Editorial Studio Design System
 * Soft sage surfaces (#F5F7F4), clean white cards (#FFFFFF),
 * Deep Teal primary actions (#005C55), Muted Sage-Teal secondary (#466460),
 * and Warm Ochre focal accents (#D97706) for playhead, waveforms & keyframes.
 * Includes full Dark Mode parity (#111413 charcoal-sage & #80D5CB teal).
 */

export interface ThemeColorPalette {
  // Primary Core Surfaces
  background: string;
  secondaryBackground: string;
  cardBackground: string;
  elevatedSurface: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  timelineBackground: string;
  canvasSurface: string;

  // Brand Primary (Deep Teal in Light / Mint-Teal in Dark)
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;

  // Brand Secondary (Muted Sage-Teal)
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;

  // Warm Ochre Accent (Playhead, Keyframes, Audio Waveforms, Highlights)
  ochre: string;
  ochreSoft: string;
  ochreBorder: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;

  // Active Accent Tokens (mapped to Deep Teal primary for buttons/tabs/selection)
  accent: string;
  accentPressed: string;
  accentSoft: string;
  accentMuted: string;
  accentBorder: string;
  accentText: string;
  textOnAccent: string;

  // Typography Hierarchy
  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  // Borders & Overlays
  border: string;
  borderSubtle: string;
  outline: string;
  outlineVariant: string;
  surfaceGlass: string;
  overlayBackdrop: string;
  scrimDark: string;

  // Semantic Status Colors
  success: string;
  successSoft: string;
  successBorder: string;
  error: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  warning: string;
  warningSoft: string;
  info: string;

  // Timeline Track Surfaces
  trackVideo: string;
  trackOverlay: string;
  trackAudio: string;
  trackAudioBorder: string;
  trackAudioWave: string;
  trackText: string;
  trackTextBorder: string;

  // Compatibility Aliases
  cliporaBg: string;
  cliporaSurface: string;
  cliporaGlass: string;
  cliporaGlassBorder: string;
  gradientPurple: string;
  gradientIndigo: string;
  gradientBlue: string;
  gradientCyan: string;
  cliporaTextMuted: string;
}

export const lightColors: ThemeColorPalette = {
  // Soft Sage Surfaces & Crisp White Cards
  background: '#F5F7F4',
  secondaryBackground: '#EFF2EE',
  cardBackground: '#FFFFFF',
  elevatedSurface: '#E8ECE7',
  surfaceContainerLow: '#EFF2EE',
  surfaceContainer: '#E8ECE7',
  surfaceContainerHigh: '#E0E5DF',
  surfaceContainerHighest: '#D8DDD7',
  timelineBackground: '#EFF2EE',
  canvasSurface: '#141817',

  // Deep Teal Primary
  primary: '#005C55',
  onPrimary: '#FFFFFF',
  primaryContainer: '#0F766E',
  onPrimaryContainer: '#A3FAEF',

  // Muted Sage-Teal Secondary
  secondary: '#466460',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#C5E6E1',
  onSecondaryContainer: '#173532',

  // Warm Ochre Accent (Playhead, Waveforms, Keyframes)
  ochre: '#D97706',
  ochreSoft: 'rgba(217, 119, 6, 0.12)',
  ochreBorder: 'rgba(217, 119, 6, 0.36)',
  tertiary: '#7D4200',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#A15600',
  onTertiaryContainer: '#FFE6D5',

  // Primary Action & Active Control Tokens
  accent: '#005C55',
  accentPressed: '#004741',
  accentSoft: '#E3F2EF',
  accentMuted: '#C5E6E1',
  accentBorder: 'rgba(0, 92, 85, 0.32)',
  accentText: '#0F766E',
  textOnAccent: '#FFFFFF',

  // Typography Hierarchy
  textPrimary: '#191C1B',
  textSecondary: '#3E4947',
  textMuted: '#6E7977',

  // Subtle Tonal Borders & Overlays
  border: '#D5DFDC',
  borderSubtle: '#E3E9E6',
  outline: '#6E7977',
  outlineVariant: '#BDC9C6',
  surfaceGlass: 'rgba(25, 28, 27, 0.04)',
  overlayBackdrop: 'rgba(25, 28, 27, 0.52)',
  scrimDark: 'rgba(17, 20, 19, 0.72)',

  // Semantic Status Colors
  success: '#15803D',
  successSoft: 'rgba(21, 128, 61, 0.11)',
  successBorder: 'rgba(21, 128, 61, 0.28)',
  error: '#BA1A1A',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  dangerBorder: 'rgba(186, 26, 26, 0.30)',
  warning: '#D97706',
  warningSoft: 'rgba(217, 119, 6, 0.14)',
  info: '#0F766E',

  // Timeline Track Surfaces (Daylight Tactile Layering)
  trackVideo: '#D9E5E2',
  trackOverlay: '#E4ECEA',
  trackAudio: '#FEF3E2',
  trackAudioBorder: 'rgba(217, 119, 6, 0.38)',
  trackAudioWave: '#D97706',
  trackText: '#E3F2EF',
  trackTextBorder: 'rgba(0, 92, 85, 0.36)',

  // Compatibility Aliases
  cliporaBg: '#F5F7F4',
  cliporaSurface: '#FFFFFF',
  cliporaGlass: 'rgba(25, 28, 27, 0.04)',
  cliporaGlassBorder: '#D5DFDC',
  gradientPurple: '#005C55',
  gradientIndigo: '#0F766E',
  gradientBlue: '#466460',
  gradientCyan: '#D97706',
  cliporaTextMuted: '#3E4947',
};

export const darkColors: ThemeColorPalette = {
  // Deep Editorial Charcoal-Sage Surfaces
  background: '#111413',
  secondaryBackground: '#191C1B',
  cardBackground: '#1D201F',
  elevatedSurface: '#272B29',
  surfaceContainerLow: '#191C1B',
  surfaceContainer: '#1D201F',
  surfaceContainerHigh: '#272B29',
  surfaceContainerHighest: '#323534',
  timelineBackground: '#0C0F0E',
  canvasSurface: '#0A0D0C',

  // Luminous Teal Primary
  primary: '#80D5CB',
  onPrimary: '#003733',
  primaryContainer: '#0F766E',
  onPrimaryContainer: '#A3FAEF',

  // Muted Sage-Teal Secondary
  secondary: '#ACCDC8',
  onSecondary: '#173532',
  secondaryContainer: '#304E4B',
  onSecondaryContainer: '#C8E9E4',

  // Warm Ochre Accent
  ochre: '#D97706',
  ochreSoft: 'rgba(217, 119, 6, 0.18)',
  ochreBorder: 'rgba(255, 183, 125, 0.38)',
  tertiary: '#FFB77D',
  onTertiary: '#4D2600',
  tertiaryContainer: '#A15600',
  onTertiaryContainer: '#FFE6D5',

  // Active Control Tokens
  accent: '#80D5CB',
  accentPressed: '#5BBDB2',
  accentSoft: 'rgba(128, 213, 203, 0.14)',
  accentMuted: 'rgba(15, 118, 110, 0.34)',
  accentBorder: 'rgba(128, 213, 203, 0.36)',
  accentText: '#A3FAEF',
  textOnAccent: '#003733',

  // Typography Hierarchy
  textPrimary: '#E1E3E0',
  textSecondary: '#BDC9C6',
  textMuted: '#889391',

  // Borders & Overlays
  border: '#323A38',
  borderSubtle: '#252B29',
  outline: '#889391',
  outlineVariant: '#3E4947',
  surfaceGlass: 'rgba(225, 227, 224, 0.06)',
  overlayBackdrop: 'rgba(8, 10, 9, 0.78)',
  scrimDark: 'rgba(12, 15, 14, 0.86)',

  // Semantic Status Colors
  success: '#4ADE80',
  successSoft: 'rgba(74, 222, 128, 0.14)',
  successBorder: 'rgba(74, 222, 128, 0.32)',
  error: '#FFB4AB',
  danger: '#FFB4AB',
  dangerSoft: 'rgba(147, 0, 10, 0.38)',
  dangerBorder: 'rgba(255, 180, 171, 0.36)',
  warning: '#FFB77D',
  warningSoft: 'rgba(161, 86, 0, 0.24)',
  info: '#80D5CB',

  // Timeline Track Surfaces
  trackVideo: '#272B29',
  trackOverlay: '#2C3432',
  trackAudio: '#2C2318',
  trackAudioBorder: 'rgba(255, 183, 125, 0.36)',
  trackAudioWave: '#FFB77D',
  trackText: '#192E2C',
  trackTextBorder: 'rgba(128, 213, 203, 0.36)',

  // Compatibility Aliases
  cliporaBg: '#111413',
  cliporaSurface: '#1D201F',
  cliporaGlass: 'rgba(225, 227, 224, 0.06)',
  cliporaGlassBorder: '#323A38',
  gradientPurple: '#0F766E',
  gradientIndigo: '#005C55',
  gradientBlue: '#304E4B',
  gradientCyan: '#D97706',
  cliporaTextMuted: '#BDC9C6',
};

export type StudioGradientPreset =
  | 'accent'
  | 'accentSoft'
  | 'ochre'
  | 'surfaceHeader'
  | 'surfacePanel'
  | 'surfaceTile'
  | 'audioClip'
  | 'textClip'
  | 'overlayClip'
  | 'danger'
  | 'playheadLine';

export type StudioGradientMap = Record<StudioGradientPreset, readonly string[]>;

export const lightGradients: StudioGradientMap = {
  // Deep Teal primary CTA, active buttons, Export, active trim handles
  accent: ['#0F766E', '#005C55'],
  // Soft sage-teal sheen for active pills, selected tools, and value badges
  accentSoft: ['#DDF2EE', '#C5E6E1'],
  // Warm Ochre accent for playhead needle, audio waveforms & highlights
  ochre: ['#F59E0B', '#D97706', '#A15600'],
  // Clean white -> soft sage surface depth for headers & docks
  surfaceHeader: ['#FFFFFF', '#F5F7F4'],
  // Crisp elevated white panel gradient
  surfacePanel: ['#FFFFFF', '#F8FAF7'],
  // Subtle sage button fill for secondary controls
  surfaceTile: ['#FFFFFF', '#EFF2EE'],
  // Warm ochre translucent tint for audio clips on timeline
  audioClip: ['rgba(217, 119, 6, 0.16)', 'rgba(217, 119, 6, 0.06)'],
  // Soft teal tint for text/subtitle clips
  textClip: ['rgba(0, 92, 85, 0.16)', 'rgba(15, 118, 110, 0.06)'],
  // Muted sage tint for overlay / PIP clips
  overlayClip: ['rgba(70, 100, 96, 0.18)', 'rgba(70, 100, 96, 0.07)'],
  // Soft crimson container for destructive actions
  danger: ['#FFDAD6', '#FFEBE8'],
  // Warm Ochre vertical playhead needle
  playheadLine: ['#F59E0B', '#D97706', 'rgba(217, 119, 6, 0.65)'],
};

export const darkGradients: StudioGradientMap = {
  accent: ['#80D5CB', '#0F766E'],
  accentSoft: ['rgba(128, 213, 203, 0.22)', 'rgba(15, 118, 110, 0.10)'],
  ochre: ['#FFB77D', '#D97706', '#A15600'],
  surfaceHeader: ['#1D201F', '#111413'],
  surfacePanel: ['#232725', '#191C1B'],
  surfaceTile: ['#2C312F', '#1D201F'],
  audioClip: ['rgba(217, 119, 6, 0.26)', 'rgba(161, 86, 0, 0.10)'],
  textClip: ['rgba(128, 213, 203, 0.22)', 'rgba(15, 118, 110, 0.09)'],
  overlayClip: ['rgba(172, 205, 200, 0.22)', 'rgba(48, 78, 75, 0.10)'],
  danger: ['rgba(186, 26, 26, 0.28)', 'rgba(105, 0, 5, 0.14)'],
  playheadLine: ['#FFB77D', '#D97706', 'rgba(217, 119, 6, 0.6)'],
};

// Default exported tokens follow the Daylight-First Editorial Studio theme
export const colors: ThemeColorPalette = lightColors;

export type ColorName = keyof ThemeColorPalette;
