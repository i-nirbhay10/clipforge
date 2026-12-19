export interface FontPreset {
  id: string;
  label: string;
  fontFamily: string;
}

export const FONT_PRESETS: readonly FontPreset[] = [
  { id: 'sans', label: 'Modern Sans', fontFamily: 'sans-serif' },
  { id: 'medium', label: 'Studio Medium', fontFamily: 'sans-serif-medium' },
  { id: 'condensed', label: 'Cinema Tall', fontFamily: 'sans-serif-condensed' },
  { id: 'serif', label: 'Editorial Serif', fontFamily: 'serif' },
  { id: 'mono', label: 'Typewriter', fontFamily: 'monospace' },
] as const;

export const TEXT_COLOR_SWATCHES: readonly string[] = [
  '#FFFFFF',
  '#E9D5FF',
  '#A78BFA',
  '#60A5FA',
  '#22D3EE',
  '#FDE047',
  '#FB7185',
  '#0B0B14',
] as const;

export interface BackgroundPreset {
  id: string;
  label: string;
  value: string | undefined;
}

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  { id: 'none', label: 'None', value: undefined },
  { id: 'darkGlass', label: 'Dark Glass', value: 'rgba(11, 11, 20, 0.78)' },
  { id: 'purple', label: 'Purple Pill', value: 'rgba(139, 92, 246, 0.88)' },
  { id: 'blue', label: 'Electric Blue', value: 'rgba(59, 130, 246, 0.88)' },
  { id: 'white', label: 'Light Box', value: 'rgba(255, 255, 255, 0.92)' },
] as const;

export interface OutlinePreset {
  id: string;
  label: string;
  strokeColor: string | undefined;
  strokeWidth: number;
}

export const OUTLINE_PRESETS: readonly OutlinePreset[] = [
  { id: 'none', label: 'None', strokeColor: undefined, strokeWidth: 0 },
  { id: 'black', label: 'Black', strokeColor: '#000000', strokeWidth: 2 },
  { id: 'purple', label: 'Purple Glow', strokeColor: '#8B5CF6', strokeWidth: 2 },
  { id: 'cyan', label: 'Cyan Rim', strokeColor: '#22D3EE', strokeWidth: 2 },
  { id: 'white', label: 'White', strokeColor: '#FFFFFF', strokeWidth: 2 },
] as const;

export interface AnimationPreset {
  id: string;
  label: string;
}

export const TEXT_ANIMATION_PRESETS: readonly AnimationPreset[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade In' },
  { id: 'pop', label: 'Pop Scale' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'pulse', label: 'Glow Pulse' },
] as const;
