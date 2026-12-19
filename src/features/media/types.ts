export type DeviceMediaKind = 'video' | 'photo';

export type MediaPickerTab = 'videos' | 'photos' | 'albums';

export type MediaSortOption =
  | 'newest'
  | 'oldest'
  | 'longest'
  | 'largest'
  | 'name';

export type MediaPermissionState =
  | 'checking'
  | 'granted'
  | 'denied'
  | 'blocked';

export interface DeviceMediaItem {
  id: string;
  uri: string;
  displayName: string;
  mediaType: DeviceMediaKind;
  durationMs: number;
  width: number;
  height: number;
  sizeBytes: number;
  dateModifiedMs: number;
  mimeType: string;
  albumId: string;
  albumName: string;
  thumbnailUri?: string | null;
}

export interface DeviceAlbum {
  id: string;
  name: string;
  count: number;
  videoCount: number;
  photoCount: number;
  coverUri: string;
  coverMediaType: DeviceMediaKind;
}

export const MEDIA_SORT_OPTIONS: readonly {
  id: MediaSortOption;
  label: string;
}[] = [
  { id: 'newest', label: 'Newest First' },
  { id: 'oldest', label: 'Oldest First' },
  { id: 'longest', label: 'Longest Duration' },
  { id: 'largest', label: 'Largest File Size' },
  { id: 'name', label: 'Name (A–Z)' },
] as const;

export const DEFAULT_PHOTO_DURATION_MS = 3000;
