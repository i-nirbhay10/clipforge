export type FilterCategory =
  | 'All'
  | 'Cinematic'
  | 'Vintage'
  | 'Retro'
  | 'Film'
  | 'Black and White'
  | 'Nature'
  | 'Portrait';

export const FILTER_CATEGORIES: readonly FilterCategory[] = [
  'All',
  'Cinematic',
  'Vintage',
  'Retro',
  'Film',
  'Black and White',
  'Nature',
  'Portrait',
] as const;

export interface FilterPresetItem {
  id: string;
  name: string;
  category: Exclude<FilterCategory, 'All'> | 'Original';
  overlayColor: string;
  accentGradient: readonly [string, string];
  maxOpacity: number;
}

export const FILTER_PRESETS: readonly FilterPresetItem[] = [
  {
    id: 'none',
    name: 'Original',
    category: 'Original',
    overlayColor: 'transparent',
    accentGradient: ['#1E1B3A', '#111324'],
    maxOpacity: 0,
  },
  {
    id: 'cinematic_teal',
    name: 'Teal & Amber',
    category: 'Cinematic',
    overlayColor: '#0E7490',
    accentGradient: ['#0E7490', '#D97706'],
    maxOpacity: 0.34,
  },
  {
    id: 'cinematic_obsidian',
    name: 'Midnight Grade',
    category: 'Cinematic',
    overlayColor: '#312E81',
    accentGradient: ['#4338CA', '#0F172A'],
    maxOpacity: 0.4,
  },
  {
    id: 'vintage_sepia',
    name: 'Warm Sepia',
    category: 'Vintage',
    overlayColor: '#92400E',
    accentGradient: ['#B45309', '#451A03'],
    maxOpacity: 0.38,
  },
  {
    id: 'vintage_1974',
    name: 'Faded 1974',
    category: 'Vintage',
    overlayColor: '#B45309',
    accentGradient: ['#D97706', '#78350F'],
    maxOpacity: 0.28,
  },
  {
    id: 'retro_synth',
    name: 'Synthwave 84',
    category: 'Retro',
    overlayColor: '#9333EA',
    accentGradient: ['#A855F7', '#EC4899'],
    maxOpacity: 0.38,
  },
  {
    id: 'retro_vapor',
    name: 'Vapor Neon',
    category: 'Retro',
    overlayColor: '#2563EB',
    accentGradient: ['#7C3AED', '#06B6D4'],
    maxOpacity: 0.34,
  },
  {
    id: 'film_gold',
    name: 'Kodak Gold',
    category: 'Film',
    overlayColor: '#CA8A04',
    accentGradient: ['#EAB308', '#854D0E'],
    maxOpacity: 0.26,
  },
  {
    id: 'film_velvet',
    name: 'Fuji Velvet',
    category: 'Film',
    overlayColor: '#4F46E5',
    accentGradient: ['#6366F1', '#1E1B4B'],
    maxOpacity: 0.28,
  },
  {
    id: 'bw_noir',
    name: 'Noir Contrast',
    category: 'Black and White',
    overlayColor: '#09090B',
    accentGradient: ['#52525B', '#09090B'],
    maxOpacity: 0.56,
  },
  {
    id: 'bw_silver',
    name: 'Silver Mono',
    category: 'Black and White',
    overlayColor: '#3F3F46',
    accentGradient: ['#A1A1AA', '#18181B'],
    maxOpacity: 0.48,
  },
  {
    id: 'nature_emerald',
    name: 'Emerald Lush',
    category: 'Nature',
    overlayColor: '#059669',
    accentGradient: ['#10B981', '#065F46'],
    maxOpacity: 0.28,
  },
  {
    id: 'nature_golden',
    name: 'Golden Hour',
    category: 'Nature',
    overlayColor: '#F59E0B',
    accentGradient: ['#FBBF24', '#B45309'],
    maxOpacity: 0.28,
  },
  {
    id: 'portrait_glow',
    name: 'Soft Portrait',
    category: 'Portrait',
    overlayColor: '#F472B6',
    accentGradient: ['#F472B6', '#8B5CF6'],
    maxOpacity: 0.22,
  },
  {
    id: 'portrait_crisp',
    name: 'Studio Crisp',
    category: 'Portrait',
    overlayColor: '#60A5FA',
    accentGradient: ['#93C5FD', '#3B82F6'],
    maxOpacity: 0.2,
  },
] as const;

export type VisualEffectId =
  | 'none'
  | 'glitch'
  | 'blur'
  | 'glow'
  | 'lightLeaks'
  | 'vhs'
  | 'motionBlur'
  | 'cinematic';

export interface VisualEffectPresetItem {
  id: VisualEffectId;
  name: string;
  tagline: string;
  accentGradient: readonly [string, string];
}

export const VISUAL_EFFECT_PRESETS: readonly VisualEffectPresetItem[] = [
  {
    id: 'none',
    name: 'None',
    tagline: 'Clean frame',
    accentGradient: ['#1D1B34', '#121222'],
  },
  {
    id: 'glitch',
    name: 'Glitch',
    tagline: 'RGB chroma split',
    accentGradient: ['#EC4899', '#06B6D4'],
  },
  {
    id: 'blur',
    name: 'Blur',
    tagline: 'Dreamy soft focus',
    accentGradient: ['#8B5CF6', '#3B82F6'],
  },
  {
    id: 'glow',
    name: 'Glow',
    tagline: 'Warm halation bloom',
    accentGradient: ['#D97706', '#FBBF24'],
  },
  {
    id: 'lightLeaks',
    name: 'Light Leaks',
    tagline: 'Prism flare burn',
    accentGradient: ['#F59E0B', '#A855F7'],
  },
  {
    id: 'vhs',
    name: 'VHS',
    tagline: 'Retro tape lines',
    accentGradient: ['#6366F1', '#DB2777'],
  },
  {
    id: 'motionBlur',
    name: 'Motion Blur',
    tagline: 'Kinetic streak',
    accentGradient: ['#3B82F6', '#22D3EE'],
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    tagline: '2.39:1 & vignette',
    accentGradient: ['#7C3AED', '#0F172A'],
  },
] as const;
