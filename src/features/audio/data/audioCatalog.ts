import type { AppIconName } from '../../../components/icons/AppIcon';

export type MusicCategory =
  | 'All'
  | 'Trending'
  | 'Viral'
  | 'Recommended'
  | 'Cinematic'
  | 'Instrumental'
  | 'Background'
  | 'Vlog'
  | 'Travel'
  | 'Gaming'
  | 'Emotional';

export const MUSIC_CATEGORIES: readonly MusicCategory[] = [
  'All',
  'Trending',
  'Viral',
  'Recommended',
  'Cinematic',
  'Instrumental',
  'Background',
  'Vlog',
  'Travel',
  'Gaming',
  'Emotional',
] as const;

export type AudioSortOption = 'popular' | 'newest' | 'duration';

export interface AudioLicenseInfo {
  type: 'CC0 Royalty-Free' | 'CC-BY 4.0';
  badge: string;
  commercialUse: boolean;
  attributionRequired: boolean;
  attributionText: string;
  usageSummary: string;
  restrictions: string;
  provider: string;
}

export interface AudioCatalogTrack {
  id: string;
  title: string;
  artist: string;
  category: Exclude<MusicCategory, 'All'>;
  secondaryCategories?: ReadonlyArray<Exclude<MusicCategory, 'All'>>;
  kind: 'music' | 'sfx';
  durationMs: number;
  hookStartMs: number;
  bpm?: number;
  popularityScore: number;
  usesLabel: string;
  trendRank?: number;
  trendBadge?: 'Viral' | 'Hot' | 'Recommended' | 'New';
  artworkColors: readonly [string, string];
  artworkIcon: AppIconName;
  synthStyle: string;
  license: AudioLicenseInfo;
  remoteStreamUrl?: string | null;
}

const STUDIO_CC0_LICENSE = (title: string, artist: string): AudioLicenseInfo => ({
  type: 'CC0 Royalty-Free',
  badge: 'CC0 Free',
  commercialUse: true,
  attributionRequired: false,
  attributionText: `"${title}" by ${artist} — Clipforge Original Studio Audio (CC0 Public Domain)`,
  usageSummary:
    'Cleared for personal, YouTube, Reels, Shorts, TikTok, and commercial video exports with no copyright claims.',
  restrictions:
    'Original royalty-free audio generated and licensed exclusively for in-editor video projects. Do not redistribute as standalone stock music.',
  provider: 'Clipforge Licensed Studio Library',
});

export const MUSIC_LIBRARY_TRACKS: readonly AudioCatalogTrack[] = [
  {
    id: 'mus_midnight_pulse',
    title: 'Midnight Pulse',
    artist: 'Nova Kade',
    category: 'Trending',
    secondaryCategories: ['Viral', 'Recommended'],
    kind: 'music',
    durationMs: 28_000,
    hookStartMs: 6_000,
    bpm: 124,
    popularityScore: 99,
    usesLabel: '248K uses',
    trendRank: 1,
    trendBadge: 'Hot',
    artworkColors: ['#FF8A00', '#D9381E'],
    artworkIcon: 'sparkles',
    synthStyle: 'synthwave',
    license: STUDIO_CC0_LICENSE('Midnight Pulse', 'Nova Kade'),
  },
  {
    id: 'mus_velvet_bounce',
    title: 'Velvet Bounce',
    artist: 'Kairo Beats',
    category: 'Viral',
    secondaryCategories: ['Trending', 'Recommended'],
    kind: 'music',
    durationMs: 24_000,
    hookStartMs: 4_500,
    bpm: 132,
    popularityScore: 97,
    usesLabel: '194K uses',
    trendRank: 2,
    trendBadge: 'Viral',
    artworkColors: ['#F59E0B', '#B91C1C'],
    artworkIcon: 'audio',
    synthStyle: 'viral_beat',
    license: STUDIO_CC0_LICENSE('Velvet Bounce', 'Kairo Beats'),
  },
  {
    id: 'mus_neon_drift',
    title: 'Neon Drift',
    artist: 'Sora Synth',
    category: 'Trending',
    secondaryCategories: ['Viral', 'Gaming'],
    kind: 'music',
    durationMs: 22_000,
    hookStartMs: 4_000,
    bpm: 128,
    popularityScore: 95,
    usesLabel: '162K uses',
    trendRank: 3,
    trendBadge: 'Hot',
    artworkColors: ['#E11D48', '#7C3AED'],
    artworkIcon: 'play',
    synthStyle: 'electronic',
    license: STUDIO_CC0_LICENSE('Neon Drift', 'Sora Synth'),
  },
  {
    id: 'mus_golden_hour_lofi',
    title: 'Golden Hour Lo-Fi',
    artist: 'Milo Park',
    category: 'Background',
    secondaryCategories: ['Recommended', 'Instrumental', 'Vlog'],
    kind: 'music',
    durationMs: 32_000,
    hookStartMs: 6_000,
    bpm: 90,
    popularityScore: 93,
    usesLabel: '138K uses',
    trendRank: 4,
    trendBadge: 'Recommended',
    artworkColors: ['#D97706', '#92400E'],
    artworkIcon: 'audio',
    synthStyle: 'lofi',
    license: STUDIO_CC0_LICENSE('Golden Hour Lo-Fi', 'Milo Park'),
  },
  {
    id: 'mus_horizon_swell',
    title: 'Horizon Swell',
    artist: 'Aurelia Strings',
    category: 'Cinematic',
    secondaryCategories: ['Instrumental', 'Recommended'],
    kind: 'music',
    durationMs: 42_000,
    hookStartMs: 10_000,
    bpm: 88,
    popularityScore: 91,
    usesLabel: '112K uses',
    trendRank: 5,
    trendBadge: 'Recommended',
    artworkColors: ['#2563EB', '#1E3A8A'],
    artworkIcon: 'film',
    synthStyle: 'cinematic',
    license: STUDIO_CC0_LICENSE('Horizon Swell', 'Aurelia Strings'),
  },
  {
    id: 'mus_sunset_acoustic',
    title: 'Sunset Acoustic',
    artist: 'Lina & Co.',
    category: 'Instrumental',
    secondaryCategories: ['Background', 'Travel'],
    kind: 'music',
    durationMs: 34_000,
    hookStartMs: 7_000,
    bpm: 104,
    popularityScore: 89,
    usesLabel: '94K uses',
    trendBadge: 'New',
    artworkColors: ['#059669', '#065F46'],
    artworkIcon: 'audio',
    synthStyle: 'acoustic',
    license: STUDIO_CC0_LICENSE('Sunset Acoustic', 'Lina & Co.'),
  },
  {
    id: 'mus_sunny_coffee',
    title: 'Morning Espresso',
    artist: 'Hana Loops',
    category: 'Vlog',
    secondaryCategories: ['Background', 'Recommended'],
    kind: 'music',
    durationMs: 24_000,
    hookStartMs: 4_000,
    bpm: 106,
    popularityScore: 88,
    usesLabel: '87K uses',
    artworkColors: ['#EA580C', '#9A3412'],
    artworkIcon: 'sparkles',
    synthStyle: 'lofi',
    license: STUDIO_CC0_LICENSE('Morning Espresso', 'Hana Loops'),
  },
  {
    id: 'mus_coastal_drive',
    title: 'Coastal Drive',
    artist: 'Solis Wave',
    category: 'Travel',
    secondaryCategories: ['Trending', 'Background'],
    kind: 'music',
    durationMs: 36_000,
    hookStartMs: 8_000,
    bpm: 118,
    popularityScore: 86,
    usesLabel: '79K uses',
    artworkColors: ['#0284C7', '#0F766E'],
    artworkIcon: 'play',
    synthStyle: 'tropical',
    license: STUDIO_CC0_LICENSE('Coastal Drive', 'Solis Wave'),
  },
  {
    id: 'mus_cyber_arena',
    title: 'Cyber Arena',
    artist: 'Vexx Audio',
    category: 'Gaming',
    secondaryCategories: ['Viral'],
    kind: 'music',
    durationMs: 30_000,
    hookStartMs: 6_000,
    bpm: 142,
    popularityScore: 85,
    usesLabel: '71K uses',
    trendBadge: 'Viral',
    artworkColors: ['#7C3AED', '#4338CA'],
    artworkIcon: 'sparkles',
    synthStyle: 'electronic',
    license: STUDIO_CC0_LICENSE('Cyber Arena', 'Vexx Audio'),
  },
  {
    id: 'mus_soft_rain_piano',
    title: 'Soft Rain Piano',
    artist: 'Clara Vance',
    category: 'Emotional',
    secondaryCategories: ['Instrumental', 'Background'],
    kind: 'music',
    durationMs: 45_000,
    hookStartMs: 9_000,
    bpm: 74,
    popularityScore: 84,
    usesLabel: '68K uses',
    artworkColors: ['#475569', '#1E293B'],
    artworkIcon: 'audio',
    synthStyle: 'piano',
    license: STUDIO_CC0_LICENSE('Soft Rain Piano', 'Clara Vance'),
  },
  {
    id: 'mus_epic_riser_suite',
    title: 'Obsidian Echo',
    artist: 'Kronos Score',
    category: 'Cinematic',
    secondaryCategories: ['Instrumental'],
    kind: 'music',
    durationMs: 38_000,
    hookStartMs: 8_000,
    bpm: 92,
    popularityScore: 82,
    usesLabel: '54K uses',
    artworkColors: ['#B45309', '#451A03'],
    artworkIcon: 'film',
    synthStyle: 'ambient',
    license: STUDIO_CC0_LICENSE('Obsidian Echo', 'Kronos Score'),
  },
] as const;

export const SOUND_EFFECT_ITEMS: readonly AudioCatalogTrack[] = [
  {
    id: 'sfx_whoosh',
    title: 'Cinema Whoosh',
    artist: 'Transition SFX',
    category: 'Cinematic',
    secondaryCategories: ['Trending'],
    kind: 'sfx',
    durationMs: 1_500,
    hookStartMs: 0,
    popularityScore: 96,
    usesLabel: '180K uses',
    trendBadge: 'Hot',
    artworkColors: ['#EA580C', '#7C2D12'],
    artworkIcon: 'sparkles',
    synthStyle: 'sfx_whoosh',
    license: STUDIO_CC0_LICENSE('Cinema Whoosh', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_bass_drop',
    title: 'Sub Bass Impact',
    artist: 'Accent SFX',
    category: 'Trending',
    secondaryCategories: ['Viral'],
    kind: 'sfx',
    durationMs: 2_000,
    hookStartMs: 0,
    popularityScore: 94,
    usesLabel: '152K uses',
    trendBadge: 'Viral',
    artworkColors: ['#DC2626', '#7F1D1D'],
    artworkIcon: 'audio',
    synthStyle: 'sfx_bass_drop',
    license: STUDIO_CC0_LICENSE('Sub Bass Impact', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_pop_click',
    title: 'Bubble Pop Accent',
    artist: 'Creator SFX',
    category: 'Viral',
    secondaryCategories: ['Vlog', 'Recommended'],
    kind: 'sfx',
    durationMs: 900,
    hookStartMs: 0,
    popularityScore: 92,
    usesLabel: '129K uses',
    trendBadge: 'Viral',
    artworkColors: ['#D97706', '#78350F'],
    artworkIcon: 'sparkles',
    synthStyle: 'sfx_pop',
    license: STUDIO_CC0_LICENSE('Bubble Pop Accent', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_shutter',
    title: 'Camera Shutter Click',
    artist: 'Vlog SFX',
    category: 'Vlog',
    secondaryCategories: ['Recommended'],
    kind: 'sfx',
    durationMs: 800,
    hookStartMs: 0,
    popularityScore: 89,
    usesLabel: '98K uses',
    artworkColors: ['#0284C7', '#0C4A6E'],
    artworkIcon: 'image',
    synthStyle: 'sfx_shutter',
    license: STUDIO_CC0_LICENSE('Camera Shutter Click', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_glitch_hit',
    title: 'Digital Glitch Cut',
    artist: 'Gaming SFX',
    category: 'Gaming',
    secondaryCategories: ['Viral'],
    kind: 'sfx',
    durationMs: 1_200,
    hookStartMs: 0,
    popularityScore: 87,
    usesLabel: '84K uses',
    artworkColors: ['#7C3AED', '#4C1D95'],
    artworkIcon: 'sparkles',
    synthStyle: 'sfx_glitch',
    license: STUDIO_CC0_LICENSE('Digital Glitch Cut', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_wind_riser',
    title: 'Atmospheric Riser',
    artist: 'Travel SFX',
    category: 'Travel',
    secondaryCategories: ['Cinematic'],
    kind: 'sfx',
    durationMs: 3_000,
    hookStartMs: 0,
    popularityScore: 84,
    usesLabel: '62K uses',
    artworkColors: ['#0D9488', '#134E4A'],
    artworkIcon: 'audio',
    synthStyle: 'sfx_riser',
    license: STUDIO_CC0_LICENSE('Atmospheric Riser', 'Clipora SFX Lab'),
  },
  {
    id: 'sfx_warm_chime',
    title: 'Soft Glass Chime',
    artist: 'Emotional SFX',
    category: 'Emotional',
    secondaryCategories: ['Background'],
    kind: 'sfx',
    durationMs: 2_200,
    hookStartMs: 0,
    popularityScore: 82,
    usesLabel: '51K uses',
    artworkColors: ['#2563EB', '#1E3A8A'],
    artworkIcon: 'sparkles',
    synthStyle: 'sfx_chime',
    license: STUDIO_CC0_LICENSE('Soft Glass Chime', 'Clipora SFX Lab'),
  },
] as const;

export function matchesAudioCategory(
  track: AudioCatalogTrack,
  category: MusicCategory,
): boolean {
  if (category === 'All') {
    return true;
  }
  if (track.category === category) {
    return true;
  }
  return Boolean(track.secondaryCategories?.includes(category));
}
