export type TransitionCategory =
  | 'All'
  | 'Basic'
  | 'Camera'
  | 'Blur'
  | 'Light'
  | 'Motion'
  | '3D';

export const TRANSITION_CATEGORIES: readonly TransitionCategory[] = [
  'All',
  'Basic',
  'Camera',
  'Blur',
  'Light',
  'Motion',
  '3D',
] as const;

export type TransitionPreviewMotion =
  | 'none'
  | 'fade'
  | 'dipBlack'
  | 'flashWhite'
  | 'zoomIn'
  | 'zoomOut'
  | 'slideLeft'
  | 'slideRight'
  | 'blur'
  | 'light'
  | 'spin'
  | 'flip3d';

export interface TransitionPresetItem {
  id: string;
  name: string;
  category: Exclude<TransitionCategory, 'All'> | 'None';
  motion: TransitionPreviewMotion;
  defaultDurationMs: number;
  palette: readonly [string, string];
  symbol: string;
}

export const TRANSITION_PRESETS: readonly TransitionPresetItem[] = [
  {
    id: 'none',
    name: 'None',
    category: 'None',
    motion: 'none',
    defaultDurationMs: 500,
    palette: ['#1D1B34', '#121222'],
    symbol: 'CUT',
  },
  {
    id: 'crossfade',
    name: 'Dissolve',
    category: 'Basic',
    motion: 'fade',
    defaultDurationMs: 700,
    palette: ['#8B5CF6', '#3B82F6'],
    symbol: 'MIX',
  },
  {
    id: 'dipToBlack',
    name: 'Dip Black',
    category: 'Basic',
    motion: 'dipBlack',
    defaultDurationMs: 800,
    palette: ['#4C1D95', '#09090B'],
    symbol: 'DIP',
  },
  {
    id: 'whiteFlash',
    name: 'White Flash',
    category: 'Basic',
    motion: 'flashWhite',
    defaultDurationMs: 450,
    palette: ['#DDD6FE', '#6366F1'],
    symbol: 'FLS',
  },
  {
    id: 'zoomIn',
    name: 'Zoom In',
    category: 'Camera',
    motion: 'zoomIn',
    defaultDurationMs: 650,
    palette: ['#7C3AED', '#2563EB'],
    symbol: 'Z+',
  },
  {
    id: 'zoomOut',
    name: 'Zoom Out',
    category: 'Camera',
    motion: 'zoomOut',
    defaultDurationMs: 650,
    palette: ['#6366F1', '#0EA5E9'],
    symbol: 'Z-',
  },
  {
    id: 'whipPan',
    name: 'Whip Pan',
    category: 'Camera',
    motion: 'slideLeft',
    defaultDurationMs: 450,
    palette: ['#9333EA', '#EC4899'],
    symbol: 'PAN',
  },
  {
    id: 'gaussianBlur',
    name: 'Soft Blur',
    category: 'Blur',
    motion: 'blur',
    defaultDurationMs: 750,
    palette: ['#818CF8', '#312E81'],
    symbol: 'BLR',
  },
  {
    id: 'zoomBlur',
    name: 'Radial Blur',
    category: 'Blur',
    motion: 'zoomIn',
    defaultDurationMs: 600,
    palette: ['#6D28D9', '#22D3EE'],
    symbol: 'RAD',
  },
  {
    id: 'lightLeak',
    name: 'Light Leak',
    category: 'Light',
    motion: 'light',
    defaultDurationMs: 850,
    palette: ['#F59E0B', '#A855F7'],
    symbol: 'LEK',
  },
  {
    id: 'prismFlare',
    name: 'Prism Flare',
    category: 'Light',
    motion: 'flashWhite',
    defaultDurationMs: 650,
    palette: ['#EC4899', '#38BDF8'],
    symbol: 'FLR',
  },
  {
    id: 'slideLeft',
    name: 'Slide Left',
    category: 'Motion',
    motion: 'slideLeft',
    defaultDurationMs: 600,
    palette: ['#3B82F6', '#8B5CF6'],
    symbol: '<<',
  },
  {
    id: 'slideRight',
    name: 'Slide Right',
    category: 'Motion',
    motion: 'slideRight',
    defaultDurationMs: 600,
    palette: ['#22D3EE', '#6366F1'],
    symbol: '>>',
  },
  {
    id: 'spin',
    name: 'Spin Cut',
    category: 'Motion',
    motion: 'spin',
    defaultDurationMs: 650,
    palette: ['#A855F7', '#06B6D4'],
    symbol: '360',
  },
  {
    id: 'cube3d',
    name: '3D Cube',
    category: '3D',
    motion: 'flip3d',
    defaultDurationMs: 800,
    palette: ['#7C3AED', '#1D4ED8'],
    symbol: '3D',
  },
  {
    id: 'flip3d',
    name: '3D Flip',
    category: '3D',
    motion: 'flip3d',
    defaultDurationMs: 750,
    palette: ['#C026D3', '#4F46E5'],
    symbol: 'FLP',
  },
] as const;
