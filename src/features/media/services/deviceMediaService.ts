import { NativeModules } from 'react-native';
import { DeviceAlbum, DeviceMediaItem, MediaSortOption } from '../types';

interface CliporaMediaNativeModule {
  queryDeviceMedia(
    mediaType: 'video' | 'photo' | 'all',
    sortBy: MediaSortOption,
    albumId: string | null,
    searchQuery: string | null,
    limit: number,
  ): Promise<DeviceMediaItem[]>;
  queryDeviceAlbums(): Promise<DeviceAlbum[]>;
  generateMediaThumbnail(
    uriString: string,
    timeMs: number,
  ): Promise<string | null>;
  generateFilmstripThumbnails(
    uriString: string,
    startMs: number,
    endMs: number,
    frameCount: number,
  ): Promise<string[]>;
  launchSystemPhotoPicker(maxItems: number): Promise<DeviceMediaItem[]>;
}

const nativeModule = NativeModules.CliporaMedia as
  | CliporaMediaNativeModule
  | undefined;

const thumbnailMemoryCache = new Map<string, string | null>();
const filmstripMemoryCache = new Map<string, string[]>();
const filmstripInflight = new Map<string, Promise<string[]>>();

export function isNativeMediaModuleAvailable(): boolean {
  return Boolean(nativeModule);
}

export async function queryDeviceMedia(params: {
  mediaType: 'video' | 'photo' | 'all';
  sortBy: MediaSortOption;
  albumId?: string | null;
  searchQuery?: string;
  limit?: number;
}): Promise<DeviceMediaItem[]> {
  if (!nativeModule) {
    return [];
  }

  const trimmedSearch = params.searchQuery?.trim() || null;
  return nativeModule.queryDeviceMedia(
    params.mediaType,
    params.sortBy,
    params.albumId ?? null,
    trimmedSearch,
    params.limit ?? 200,
  );
}

export async function queryDeviceAlbums(): Promise<DeviceAlbum[]> {
  if (!nativeModule) {
    return [];
  }
  return nativeModule.queryDeviceAlbums();
}

export async function getOrGenerateThumbnail(
  uri: string,
  timeMs: number = 0,
): Promise<string | null> {
  const key = `${uri}_${timeMs}`;
  if (thumbnailMemoryCache.has(key)) {
    return thumbnailMemoryCache.get(key) ?? null;
  }

  if (!nativeModule) {
    return null;
  }

  try {
    const thumbUri = await nativeModule.generateMediaThumbnail(uri, timeMs);
    thumbnailMemoryCache.set(key, thumbUri);
    return thumbUri;
  } catch {
    return null;
  }
}

const MAX_FILMSTRIP_CACHE_ENTRIES = 48;

export async function getOrGenerateFilmstrip(
  uri: string,
  startMs: number,
  endMs: number,
  frameCount: number,
): Promise<string[]> {
  const safeCount = Math.max(1, Math.min(16, Math.round(frameCount)));
  const qStart = Math.floor(Math.max(0, startMs) / 200) * 200;
  const qEnd = Math.max(qStart + 200, Math.floor(endMs / 200) * 200);
  const key = `${uri}_${qStart}_${qEnd}_${safeCount}`;

  const cached = filmstripMemoryCache.get(key);
  if (cached) {
    return cached;
  }

  if (
    !nativeModule ||
    typeof nativeModule.generateFilmstripThumbnails !== 'function'
  ) {
    return [];
  }

  const inflight = filmstripInflight.get(key);
  if (inflight) {
    return inflight;
  }

  const request = nativeModule
    .generateFilmstripThumbnails(uri, qStart, qEnd, safeCount)
    .then(frames => {
      const valid = Array.isArray(frames) ? frames.filter(Boolean) : [];
      if (valid.length > 0) {
        if (filmstripMemoryCache.size >= MAX_FILMSTRIP_CACHE_ENTRIES) {
          const oldestKey = filmstripMemoryCache.keys().next().value;
          if (oldestKey) {
            filmstripMemoryCache.delete(oldestKey);
          }
        }
        filmstripMemoryCache.set(key, valid);
      }
      return valid;
    })
    .catch(() => [])
    .finally(() => {
      filmstripInflight.delete(key);
    });

  filmstripInflight.set(key, request);
  return request;
}

export async function launchSystemPhotoPicker(
  maxItems: number = 25,
): Promise<DeviceMediaItem[]> {
  if (!nativeModule) {
    return [];
  }
  return nativeModule.launchSystemPhotoPicker(maxItems);
}
