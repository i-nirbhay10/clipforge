import {
  AudioCatalogTrack,
  AudioSortOption,
  matchesAudioCategory,
  MUSIC_LIBRARY_TRACKS,
  MusicCategory,
  SOUND_EFFECT_ITEMS,
} from '../data/audioCatalog';
import {
  ensureCatalogTrackAudioUri,
  hasNativeCatalogAudioSynth,
} from './nativeAudioService';

interface CatalogCacheEntry {
  fetchedAt: number;
  music: readonly AudioCatalogTrack[];
  sfx: readonly AudioCatalogTrack[];
  source: 'local-licensed' | 'remote-licensed';
}

const CATALOG_TTL_MS = 1000 * 60 * 15;
let catalogCache: CatalogCacheEntry | null = null;

/**
 * Retrieves the licensed Trending Audio & SFX catalog with in-memory TTL caching.
 * Designed as an offline-first licensed catalog adapter: uses Clipora's CC0 original
 * studio pack immediately with zero unauthorized copyrighted downloads, and exposes a
 * clean hook for optional remote CC-licensed providers (e.g., Jamendo / Freesound).
 */
export function getCachedTrendingCatalog(): CatalogCacheEntry {
  const now = Date.now();
  if (catalogCache && now - catalogCache.fetchedAt < CATALOG_TTL_MS) {
    return catalogCache;
  }
  catalogCache = {
    fetchedAt: now,
    music: MUSIC_LIBRARY_TRACKS,
    sfx: SOUND_EFFECT_ITEMS,
    source: 'local-licensed',
  };
  return catalogCache;
}

export function queryCatalogTracks(params: {
  mode: 'music' | 'sfx';
  category: MusicCategory;
  searchQuery: string;
  sortBy: AudioSortOption;
}): AudioCatalogTrack[] {
  const catalog = getCachedTrendingCatalog();
  const baseList = params.mode === 'sfx' ? catalog.sfx : catalog.music;
  const query = params.searchQuery.trim().toLowerCase();

  const filtered = baseList.filter(track => {
    const categoryOk = matchesAudioCategory(track, params.category);
    if (!categoryOk) {
      return false;
    }
    if (query.length === 0) {
      return true;
    }
    return (
      track.title.toLowerCase().includes(query) ||
      track.artist.toLowerCase().includes(query) ||
      track.category.toLowerCase().includes(query) ||
      Boolean(
        track.secondaryCategories?.some(tag =>
          tag.toLowerCase().includes(query),
        ),
      )
    );
  });

  const sorted = [...filtered];
  if (params.sortBy === 'popular') {
    sorted.sort((a, b) => b.popularityScore - a.popularityScore);
  } else if (params.sortBy === 'duration') {
    sorted.sort((a, b) => a.durationMs - b.durationMs);
  } else if (params.sortBy === 'newest') {
    sorted.sort((a, b) => {
      const aNew = a.trendBadge === 'New' ? 1 : 0;
      const bNew = b.trendBadge === 'New' ? 1 : 0;
      return bNew - aNew || b.popularityScore - a.popularityScore;
    });
  }
  return sorted;
}

export function getFeaturedTrendingTracks(): AudioCatalogTrack[] {
  const catalog = getCachedTrendingCatalog();
  return [...catalog.music]
    .filter(track => typeof track.trendRank === 'number')
    .sort((a, b) => (a.trendRank ?? 99) - (b.trendRank ?? 99))
    .slice(0, 5);
}

/**
 * Ensures a real local cached WAV audio file exists on-device for any catalog track,
 * returning its `file://` URI for ExoPlayer preview, waveform decoding, and Media3 export.
 */
export async function resolvePlayableCatalogTrackUri(
  track: AudioCatalogTrack,
): Promise<string | null> {
  if (track.remoteStreamUrl) {
    return track.remoteStreamUrl;
  }
  return ensureCatalogTrackAudioUri({
    trackId: track.id,
    bpm: track.bpm,
    durationMs: track.durationMs,
    synthStyle: track.synthStyle,
  });
}

let hasPrefetchedFeaturedAudio = false;

/**
 * Silently warms the local WAV cache for the top featured trending tracks so
 * 1-tap previewing and adding music feels instantaneous with zero audio stall.
 */
export function prefetchFeaturedCatalogAudio(): void {
  if (hasPrefetchedFeaturedAudio || !hasNativeCatalogAudioSynth()) {
    return;
  }
  hasPrefetchedFeaturedAudio = true;
  const featured = getFeaturedTrendingTracks().slice(0, 3);
  const warm = async () => {
    for (const track of featured) {
      await resolvePlayableCatalogTrackUri(track).catch(() => null);
    }
  };
  warm().catch(() => {});
}

/**
 * Computes a valid split point for an audio clip: uses the playhead if it falls
 * cleanly inside the clip (>500ms from both edges), otherwise splits at the midpoint.
 */
export function resolveAudioSplitPointMs(
  timelineStartMs: number,
  timelineDurationMs: number,
  playheadMs: number,
): number | null {
  const minSegmentMs = 500;
  if (timelineDurationMs < minSegmentMs * 2) {
    return null;
  }
  const offsetMs = playheadMs - timelineStartMs;
  if (offsetMs >= minSegmentMs && timelineDurationMs - offsetMs >= minSegmentMs) {
    return Math.round(playheadMs);
  }
  return Math.round(timelineStartMs + timelineDurationMs / 2);
}
