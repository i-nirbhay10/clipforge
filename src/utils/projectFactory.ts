import { AspectRatioPreset, Project } from '../types';
import { generateId } from './id';

export interface CanvasDimensions {
  width: number;
  height: number;
  label: string;
}

export const ASPECT_RATIO_PRESETS: Record<AspectRatioPreset, CanvasDimensions> = {
  '9:16': { width: 1080, height: 1920, label: 'Portrait' },
  '16:9': { width: 1920, height: 1080, label: 'Landscape' },
  '1:1': { width: 1080, height: 1080, label: 'Square' },
  '4:5': { width: 1080, height: 1350, label: 'Social' },
};

export interface CreateProjectOptions {
  name?: string;
  aspectRatio?: AspectRatioPreset;
  frameRate?: 30 | 60;
}

export function createEmptyProject(options: CreateProjectOptions = {}): Project {
  const now = Date.now();
  const aspectRatio: AspectRatioPreset = options.aspectRatio ?? '9:16';
  const dimensions = ASPECT_RATIO_PRESETS[aspectRatio];
  const trimmedName = options.name?.trim();

  return {
    id: generateId('proj'),
    name: trimmedName && trimmedName.length > 0 ? trimmedName : 'Untitled Project',
    status: 'draft',
    canvasWidth: dimensions.width,
    canvasHeight: dimensions.height,
    frameRate: options.frameRate ?? 30,
    aspectRatio,
    thumbnailUri: null,
    durationMs: 0,
    createdAt: now,
    updatedAt: now,
    timeline: {
      durationMs: 0,
      tracks: [
        {
          id: generateId('track_vid'),
          type: 'video',
          name: 'Main Video',
          order: 0,
          isMuted: false,
          isLocked: false,
          clips: [],
        },
        {
          id: generateId('track_ovl'),
          type: 'overlay',
          name: 'Overlay / PIP',
          order: 1,
          isMuted: false,
          isLocked: false,
          clips: [],
        },
        {
          id: generateId('track_aud'),
          type: 'audio',
          name: 'Audio',
          order: 2,
          isMuted: false,
          isLocked: false,
          clips: [],
        },
        {
          id: generateId('track_txt'),
          type: 'text',
          name: 'Text & Subtitles',
          order: 3,
          isMuted: false,
          isLocked: false,
          clips: [],
        },
      ],
    },
  };
}

export function cloneProjectAsDuplicate(source: Project): Project {
  const now = Date.now();
  const clonedTimeline = JSON.parse(JSON.stringify(source.timeline)) as Project['timeline'];

  return {
    ...source,
    id: generateId('proj'),
    name: `${source.name} (Copy)`,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    timeline: clonedTimeline,
  };
}

