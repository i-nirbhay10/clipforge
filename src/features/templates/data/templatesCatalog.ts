import { ImageSourcePropType } from 'react-native';
import { STITCH_IMAGES } from '../../../assets/stitch';
import { AspectRatioPreset } from '../../../types';

export type TemplateCategory =
  | 'All'
  | 'Reels'
  | 'Vlog'
  | 'Travel'
  | 'Product'
  | 'Film'
  | 'Trending'
  | 'Shorts'
  | 'Cinematic';

export const TEMPLATE_CATEGORIES: readonly TemplateCategory[] = [
  'All',
  'Reels',
  'Vlog',
  'Travel',
  'Product',
  'Film',
  'Shorts',
] as const;

export const STARTER_CHIP_CATEGORIES: readonly TemplateCategory[] = [
  'All',
  'Reels',
  'Vlog',
  'Film',
] as const;

export interface VideoTemplateItem {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<TemplateCategory, 'All'>;
  secondaryCategories?: ReadonlyArray<Exclude<TemplateCategory, 'All'>>;
  aspectRatio: AspectRatioPreset;
  frameRate: 30 | 60;
  durationMs: number;
  clipSlots: number;
  usesLabel: string;
  badge?: 'Featured' | 'Trending' | '60 FPS' | 'Editorial' | 'New';
  palette: readonly [string, string];
  coverImage: ImageSourcePropType;
  defaultTitleText: string;
  defaultTitleColor: string;
  audioTitle: string;
  audioDurationMs: number;
  audioTrackId: string;
  audioSynthStyle: string;
  audioBpm: number;
}

export const VIDEO_TEMPLATES: readonly VideoTemplateItem[] = [
  {
    id: 'tpl_editorial_reel',
    title: 'Morning Ritual',
    subtitle: 'Beat-synced daylight cuts with warm typography & soft lo-fi groove',
    category: 'Reels',
    secondaryCategories: ['Trending', 'Vlog', 'Product'],
    aspectRatio: '9:16',
    frameRate: 30,
    durationMs: 15_000,
    clipSlots: 4,
    usesLabel: '142K uses',
    badge: 'Featured',
    palette: ['#0F766E', '#134E4A'],
    coverImage: STITCH_IMAGES.espressoPreview,
    defaultTitleText: 'MORNING RITUAL',
    defaultTitleColor: '#FFFFFF',
    audioTitle: 'Golden Hour Lo-Fi',
    audioDurationMs: 15_000,
    audioTrackId: 'mus_golden_hour_lofi',
    audioSynthStyle: 'lofi',
    audioBpm: 90,
  },
  {
    id: 'tpl_kyoto_film',
    title: 'Kyoto Slow Cut',
    subtitle: 'Widescreen cinema framing with orchestral swell & smooth fades',
    category: 'Travel',
    secondaryCategories: ['Film', 'Cinematic', 'Vlog'],
    aspectRatio: '16:9',
    frameRate: 30,
    durationMs: 30_000,
    clipSlots: 5,
    usesLabel: '96K uses',
    badge: 'Editorial',
    palette: ['#1E3A5F', '#0F172A'],
    coverImage: STITCH_IMAGES.projectKyoto,
    defaultTitleText: 'KYOTO SLOW CUT',
    defaultTitleColor: '#F5F7F4',
    audioTitle: 'Horizon Swell',
    audioDurationMs: 30_000,
    audioTrackId: 'mus_horizon_swell',
    audioSynthStyle: 'cinematic',
    audioBpm: 88,
  },
  {
    id: 'tpl_studio_desk',
    title: 'Desk Setup Tour',
    subtitle: 'Minimalist creator desk setup with crisp 60 FPS product cuts',
    category: 'Product',
    secondaryCategories: ['Shorts', 'Reels', 'Vlog'],
    aspectRatio: '9:16',
    frameRate: 60,
    durationMs: 18_000,
    clipSlots: 3,
    usesLabel: '84K uses',
    badge: '60 FPS',
    palette: ['#466460', '#1E3A37'],
    coverImage: STITCH_IMAGES.projectDesk,
    defaultTitleText: 'DESK SETUP TOUR',
    defaultTitleColor: '#FFFFFF',
    audioTitle: 'Morning Espresso',
    audioDurationMs: 18_000,
    audioTrackId: 'mus_sunny_coffee',
    audioSynthStyle: 'lofi',
    audioBpm: 106,
  },
  {
    id: 'tpl_coastal_weekend',
    title: 'Coastal Weekend',
    subtitle: 'Sunlit travel cuts with acoustic warmth & breezy transitions',
    category: 'Travel',
    secondaryCategories: ['Vlog', 'Trending', 'Reels'],
    aspectRatio: '9:16',
    frameRate: 30,
    durationMs: 24_000,
    clipSlots: 6,
    usesLabel: '118K uses',
    badge: 'Editorial',
    palette: ['#0284C7', '#0F766E'],
    coverImage: STITCH_IMAGES.templateWeekend,
    defaultTitleText: 'COASTAL WEEKEND',
    defaultTitleColor: '#FFFFFF',
    audioTitle: 'Coastal Drive',
    audioDurationMs: 24_000,
    audioTrackId: 'mus_coastal_drive',
    audioSynthStyle: 'tropical',
    audioBpm: 118,
  },
  {
    id: 'tpl_fast_beat_reel',
    title: 'Cafe B-Roll',
    subtitle: 'High-energy macro espresso cuts synced to 132 BPM viral drop',
    category: 'Product',
    secondaryCategories: ['Reels', 'Trending', 'Shorts'],
    aspectRatio: '9:16',
    frameRate: 60,
    durationMs: 12_000,
    clipSlots: 4,
    usesLabel: '129K uses',
    badge: '60 FPS',
    palette: ['#D97706', '#92400E'],
    coverImage: STITCH_IMAGES.clipExtraction,
    defaultTitleText: 'CAFE B-ROLL',
    defaultTitleColor: '#FEF3C7',
    audioTitle: 'Velvet Bounce',
    audioDurationMs: 12_000,
    audioTrackId: 'mus_velvet_bounce',
    audioSynthStyle: 'viral_beat',
    audioBpm: 132,
  },
  {
    id: 'tpl_pour_over_story',
    title: 'Morning Pour',
    subtitle: 'Editorial vertical story with golden highlights & subtle dissolves',
    category: 'Vlog',
    secondaryCategories: ['Reels', 'Film'],
    aspectRatio: '9:16',
    frameRate: 30,
    durationMs: 15_000,
    clipSlots: 4,
    usesLabel: '74K uses',
    badge: 'New',
    palette: ['#005C55', '#173532'],
    coverImage: STITCH_IMAGES.clipPour,
    defaultTitleText: 'MORNING POUR',
    defaultTitleColor: '#FFFFFF',
    audioTitle: 'Golden Hour Lo-Fi',
    audioDurationMs: 15_000,
    audioTrackId: 'mus_golden_hour_lofi',
    audioSynthStyle: 'lofi',
    audioBpm: 90,
  },
] as const;

export function matchesTemplateCategory(
  item: VideoTemplateItem,
  category: TemplateCategory,
): boolean {
  if (category === 'All') {
    return true;
  }
  return (
    item.category === category ||
    Boolean(item.secondaryCategories?.includes(category))
  );
}
