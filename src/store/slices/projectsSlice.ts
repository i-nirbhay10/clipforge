import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AspectRatioPreset,
  CanvasBackground,
  ClipAnimation,
  ClipChromaKey,
  ClipMask,
  ColorGradingSettings,
  CropPreset,
  KeyframeProperty,
  Project,
  ProjectHistoryState,
  SpeedRampPresetId,
  StickerCategory,
  StickerMotion,
  TimelineClip,
  TimelineTrack,
  Vec2,
} from '../../types';
import {
  ASPECT_RATIO_PRESETS,
  cloneProjectAsDuplicate,
  createEmptyProject,
  CreateProjectOptions,
  generateId,
  getSpeedRampAverageMultiplier,
} from '../../utils';

export const MIN_TRACK_VOLUME = 0;
export const MAX_TRACK_VOLUME = 1.5;
export const DEFAULT_VIDEO_TRACK_VOLUME = 1;
/** By default, added audio tracks match the maximum level of the video track volume (150%). */
export const DEFAULT_AUDIO_TRACK_VOLUME = MAX_TRACK_VOLUME;
export const TRACK_VOLUME_STEP = 0.05;

export function clampTrackVolume(volume: number): number {
  return Math.min(MAX_TRACK_VOLUME, Math.max(MIN_TRACK_VOLUME, volume));
}

export interface ImportedMediaPayload {
  uri: string;
  displayName: string;
  mediaType: 'video' | 'photo';
  durationMs: number;
  width: number;
  height: number;
  thumbnailUri?: string | null;
}

export interface ProjectsState {
  items: Project[];
  activeProjectId: string | null;
  historyByProjectId: Record<string, ProjectHistoryState>;
}

const initialState: ProjectsState = {
  items: [],
  activeProjectId: null,
  historyByProjectId: {},
};

const MAX_HISTORY_DEPTH = 50;
const PHOTO_DEFAULT_MS = 3000;
const MIN_CLIP_DURATION_MS = 400;
const HISTORY_COALESCE_WINDOW_MS = 600;

let lastHistoryBurst: { projectId: string; key: string; at: number } | null =
  null;

function pushHistorySnapshot(
  state: ProjectsState,
  project: Project,
  coalesceKey?: string,
) {
  const now = Date.now();
  if (
    coalesceKey &&
    lastHistoryBurst &&
    lastHistoryBurst.projectId === project.id &&
    lastHistoryBurst.key === coalesceKey &&
    now - lastHistoryBurst.at < HISTORY_COALESCE_WINDOW_MS
  ) {
    lastHistoryBurst.at = now;
    return;
  }

  lastHistoryBurst = coalesceKey
    ? { projectId: project.id, key: coalesceKey, at: now }
    : null;

  const history =
    state.historyByProjectId[project.id] ?? { past: [], future: [] };
  history.past.push(
    JSON.parse(JSON.stringify(project.timeline)) as Project['timeline'],
  );
  if (history.past.length > MAX_HISTORY_DEPTH) {
    history.past.shift();
  }
  history.future = [];
  state.historyByProjectId[project.id] = history;
}

function getVideoTimelineEndMs(project: Project): number {
  const videoTrack = project.timeline.tracks.find(t => t.type === 'video');
  if (!videoTrack || videoTrack.clips.length === 0) {
    return 0;
  }
  let maxEnd = 0;
  for (const clip of videoTrack.clips) {
    const end = clip.timelineStartMs + clip.timelineDurationMs;
    if (end > maxEnd) {
      maxEnd = end;
    }
  }
  return maxEnd;
}

/**
 * Fits an audio clip's start/duration cleanly within the video track's timeline
 * bounds so adding, moving, or resizing audio never expands the overall timeline.
 */
function clampAudioClipToVideoBounds(clip: TimelineClip, videoEndMs: number) {
  if (videoEndMs <= 0) {
    return;
  }
  const minDur = Math.min(MIN_CLIP_DURATION_MS, videoEndMs);
  const maxStart = Math.max(0, videoEndMs - minDur);
  let startMs = Math.max(0, Math.round(clip.timelineStartMs));
  if (startMs > maxStart) {
    startMs = maxStart;
  }
  const availableMs = Math.max(minDur, videoEndMs - startMs);
  const nextDurationMs = Math.max(
    minDur,
    Math.min(Math.round(clip.timelineDurationMs), availableMs),
  );
  clip.timelineStartMs = startMs;
  clip.timelineDurationMs = nextDurationMs;
  clip.sourceEndMs = Math.max(
    clip.sourceStartMs + minDur,
    clip.sourceStartMs + Math.round(nextDurationMs * (clip.playbackSpeed || 1)),
  );
  const maxFade = Math.floor(nextDurationMs / 2);
  if (clip.fadeInMs > maxFade) {
    clip.fadeInMs = maxFade;
  }
  if (clip.fadeOutMs > maxFade) {
    clip.fadeOutMs = maxFade;
  }
}

function recalculateTimelineDuration(project: Project) {
  const videoTrack = project.timeline.tracks.find(t => t.type === 'video');
  const firstVideoClip = videoTrack?.clips[0] ?? null;
  if (firstVideoClip?.thumbnailUri) {
    project.thumbnailUri = firstVideoClip.thumbnailUri;
  } else if (!firstVideoClip) {
    project.thumbnailUri = null;
  }

  const videoEndMs = getVideoTimelineEndMs(project);
  if (videoEndMs > 0) {
    // Keep overall timeline dimensions anchored to the video track and keep
    // audio clips fitted inside the video's timeline span.
    for (const track of project.timeline.tracks) {
      if (track.type === 'audio') {
        for (const clip of track.clips) {
          if (clip.timelineStartMs + clip.timelineDurationMs > videoEndMs) {
            clampAudioClipToVideoBounds(clip, videoEndMs);
          }
        }
      }
    }
    project.timeline.durationMs = videoEndMs;
    project.durationMs = videoEndMs;
    project.updatedAt = Date.now();
    return;
  }

  let maxEnd = 0;
  for (const track of project.timeline.tracks) {
    for (const clip of track.clips) {
      const end = clip.timelineStartMs + clip.timelineDurationMs;
      if (end > maxEnd) {
        maxEnd = end;
      }
    }
  }
  project.timeline.durationMs = maxEnd;
  project.durationMs = maxEnd;
  project.updatedAt = Date.now();
}

function reflowPrimaryVideoTrack(track: TimelineTrack) {
  if (track.type !== 'video') {
    return;
  }
  let cursor = 0;
  for (const clip of track.clips) {
    clip.timelineStartMs = cursor;
    cursor += clip.timelineDurationMs;
  }
}

/**
 * Preserves independent clip start offsets and intentional gaps on a video track
 * while ensuring sibling clips remain ordered and never overlap each other.
 */
function resolveVideoTrackOverlaps(track: TimelineTrack) {
  if (track.type !== 'video' || track.clips.length <= 1) {
    return;
  }
  track.clips.sort((a, b) => a.timelineStartMs - b.timelineStartMs);
  for (let i = 1; i < track.clips.length; i += 1) {
    const prev = track.clips[i - 1]!;
    const curr = track.clips[i]!;
    const prevEnd = prev.timelineStartMs + prev.timelineDurationMs;
    if (curr.timelineStartMs < prevEnd) {
      curr.timelineStartMs = prevEnd;
    }
  }
}

function findClipLocation(
  project: Project,
  clipId: string,
): { track: TimelineTrack; clipIndex: number; clip: TimelineClip } | null {
  for (const track of project.timeline.tracks) {
    const clipIndex = track.clips.findIndex(c => c.id === clipId);
    if (clipIndex !== -1) {
      const clip = track.clips[clipIndex];
      if (clip) {
        return { track, clipIndex, clip };
      }
    }
  }
  return null;
}

function findOrCreateTrack(
  project: Project,
  type: TimelineTrack['type'],
  defaultName: string,
): TimelineTrack {
  const existing = project.timeline.tracks.find(t => t.type === type);
  if (existing) {
    return existing;
  }
  const created: TimelineTrack = {
    id: generateId(`track_${type}`),
    type,
    name: defaultName,
    order: project.timeline.tracks.length,
    isMuted: false,
    isLocked: false,
    clips: [],
  };
  project.timeline.tracks.push(created);
  return created;
}

function buildClipsFromMedia(
  mediaItems: ImportedMediaPayload[],
  trackId: string,
  startingTimelineMs: number,
): TimelineClip[] {
  let cursorMs = startingTimelineMs;

  return mediaItems.map(item => {
    const durationMs =
      item.mediaType === 'photo'
        ? PHOTO_DEFAULT_MS
        : Math.max(500, Math.round(item.durationMs || PHOTO_DEFAULT_MS));

    const clip: TimelineClip = {
      id: generateId('clip'),
      trackId,
      type: item.mediaType === 'photo' ? 'image' : 'video',
      mediaSourceUri: item.uri,
      displayName: item.displayName,
      thumbnailUri:
        item.thumbnailUri ?? (item.mediaType === 'photo' ? item.uri : null),
      timelineStartMs: cursorMs,
      timelineDurationMs: durationMs,
      sourceStartMs: 0,
      sourceEndMs: durationMs,
      playbackSpeed: 1,
      volume: 1,
      isMuted: item.mediaType === 'photo',
      fadeInMs: 0,
      fadeOutMs: 0,
      opacity: 1,
      transform: {
        position: { x: 0, y: 0 },
        scale: 1,
        rotationDeg: 0,
      },
      effects: [],
      transitionIn: null,
      transitionOut: null,
      textStyle: null,
      keyframes: [],
    };

    cursorMs += durationMs;
    return clip;
  });
}

function inferAspectRatio(item?: ImportedMediaPayload): AspectRatioPreset {
  if (!item || item.width <= 0 || item.height <= 0) {
    return '9:16';
  }
  const ratio = item.width / item.height;
  if (ratio >= 1.45) {
    return '16:9';
  }
  if (ratio >= 0.9 && ratio <= 1.12) {
    return '1:1';
  }
  if (ratio > 0.72 && ratio < 0.9) {
    return '4:5';
  }
  return '9:16';
}

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    createProject: {
      reducer(state, action: PayloadAction<Project>) {
        state.items.unshift(action.payload);
        state.activeProjectId = action.payload.id;
        state.historyByProjectId[action.payload.id] = { past: [], future: [] };
      },
      prepare(options: CreateProjectOptions = {}) {
        return { payload: createEmptyProject(options) };
      },
    },
    createProjectFromMedia: {
      reducer(state, action: PayloadAction<Project>) {
        state.items.unshift(action.payload);
        state.activeProjectId = action.payload.id;
        state.historyByProjectId[action.payload.id] = { past: [], future: [] };
      },
      prepare(params: { name?: string; mediaItems: ImportedMediaPayload[] }) {
        const first = params.mediaItems[0];
        const aspectRatio = inferAspectRatio(first);
        const dimensions = ASPECT_RATIO_PRESETS[aspectRatio];
        const fallbackName = first
          ? first.displayName.replace(/\.[^/.]+$/, '')
          : 'Untitled Project';
        const project = createEmptyProject({
          name: params.name?.trim() || fallbackName,
          aspectRatio,
        });
        project.canvasWidth = dimensions.width;
        project.canvasHeight = dimensions.height;

        const mainTrack = project.timeline.tracks[0];
        if (mainTrack && params.mediaItems.length > 0) {
          const clips = buildClipsFromMedia(params.mediaItems, mainTrack.id, 0);
          mainTrack.clips = clips;
          const totalDurationMs = clips.reduce(
            (sum, clip) => sum + clip.timelineDurationMs,
            0,
          );
          project.timeline.durationMs = totalDurationMs;
          project.durationMs = totalDurationMs;
          project.thumbnailUri = clips[0]?.thumbnailUri ?? null;
          project.status = 'active';
        }

        return { payload: project };
      },
    },
    appendMediaToProject(
      state,
      action: PayloadAction<{
        projectId: string;
        mediaItems: ImportedMediaPayload[];
        targetTrackType?: 'video' | 'overlay';
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project || action.payload.mediaItems.length === 0) {
        return;
      }

      pushHistorySnapshot(state, project);
      const track =
        action.payload.targetTrackType === 'overlay'
          ? findOrCreateTrack(project, 'overlay', 'Overlay / PIP')
          : findOrCreateTrack(project, 'video', 'Main Video');

      const existingEndMs = track.clips.reduce(
        (maxEnd, clip) =>
          Math.max(maxEnd, clip.timelineStartMs + clip.timelineDurationMs),
        0,
      );
      const addedClips = buildClipsFromMedia(
        action.payload.mediaItems,
        track.id,
        existingEndMs,
      );
      track.clips.push(...addedClips);
      if (!project.thumbnailUri) {
        project.thumbnailUri = addedClips[0]?.thumbnailUri ?? null;
      }
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    splitClipAtPlayhead(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        playheadMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc) {
        return;
      }
      const { track, clipIndex, clip } = loc;
      if (track.isLocked) {
        return;
      }
      const offsetMs = Math.round(
        action.payload.playheadMs - clip.timelineStartMs,
      );
      if (
        offsetMs < MIN_CLIP_DURATION_MS ||
        clip.timelineDurationMs - offsetMs < MIN_CLIP_DURATION_MS
      ) {
        return;
      }

      pushHistorySnapshot(state, project);

      const sourceDeltaMs = Math.round(offsetMs * clip.playbackSpeed);
      const splitSourceMs = clip.sourceStartMs + sourceDeltaMs;
      const remainingTimelineMs = clip.timelineDurationMs - offsetMs;

      const firstKeyframes = clip.keyframes.filter(kf => kf.timeMs < offsetMs);
      const secondKeyframes = clip.keyframes
        .filter(kf => kf.timeMs >= offsetMs)
        .map(kf => ({
          ...kf,
          id: generateId('kf'),
          timeMs: Math.max(0, Math.round(kf.timeMs - offsetMs)),
        }));

      const secondHalf: TimelineClip = {
        ...(JSON.parse(JSON.stringify(clip)) as TimelineClip),
        id: generateId('clip'),
        timelineStartMs: clip.timelineStartMs + offsetMs,
        timelineDurationMs: remainingTimelineMs,
        sourceStartMs: splitSourceMs,
        sourceEndMs: clip.sourceEndMs,
        transitionIn: null,
        fadeInMs: 0,
        fadeOutMs: Math.min(clip.fadeOutMs, remainingTimelineMs),
        keyframes: secondKeyframes,
      };

      clip.timelineDurationMs = offsetMs;
      clip.sourceEndMs = splitSourceMs;
      clip.transitionOut = null;
      clip.fadeOutMs = 0;
      clip.fadeInMs = Math.min(clip.fadeInMs, offsetMs);
      clip.keyframes = firstKeyframes;

      track.clips.splice(clipIndex + 1, 0, secondHalf);
      recalculateTimelineDuration(project);
    },
    trimClip(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        edge: 'start' | 'end';
        deltaMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc) {
        return;
      }
      const { track, clip } = loc;
      if (track.isLocked) {
        return;
      }
      const { edge, deltaMs } = action.payload;

      const videoEndMs = getVideoTimelineEndMs(project);
      let nextDuration =
        edge === 'end'
          ? clip.timelineDurationMs + deltaMs
          : clip.timelineDurationMs - deltaMs;
      if (track.type === 'audio' && edge === 'end' && videoEndMs > 0) {
        const maxAllowedDuration = Math.max(
          MIN_CLIP_DURATION_MS,
          videoEndMs - clip.timelineStartMs,
        );
        nextDuration = Math.min(nextDuration, maxAllowedDuration);
      }
      if (nextDuration < MIN_CLIP_DURATION_MS) {
        return;
      }

      pushHistorySnapshot(state, project, `trim:${clip.id}:${edge}`);

      if (edge === 'end') {
        const appliedEndDelta = nextDuration - clip.timelineDurationMs;
        clip.timelineDurationMs = nextDuration;
        clip.sourceEndMs = Math.max(
          clip.sourceStartMs + MIN_CLIP_DURATION_MS,
          clip.sourceEndMs + Math.round(appliedEndDelta * clip.playbackSpeed),
        );
      } else {
        const nextStart = Math.max(0, Math.round(clip.timelineStartMs + deltaMs));
        const appliedDelta = nextStart - clip.timelineStartMs;
        const clampedDuration = Math.max(
          MIN_CLIP_DURATION_MS,
          clip.timelineDurationMs - appliedDelta,
        );
        const clampedSourceStart = Math.max(
          0,
          clip.sourceStartMs + Math.round(appliedDelta * clip.playbackSpeed),
        );
        clip.timelineStartMs = nextStart;
        clip.sourceStartMs = clampedSourceStart;
        clip.timelineDurationMs = clampedDuration;
        if (clip.sourceEndMs < clip.sourceStartMs + MIN_CLIP_DURATION_MS) {
          clip.sourceEndMs =
            clip.sourceStartMs +
            Math.round(clampedDuration * clip.playbackSpeed);
        }
      }

      resolveVideoTrackOverlaps(track);
      recalculateTimelineDuration(project);
    },
    setClipTrimRange(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        sourceStartMs: number;
        sourceEndMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const safeStart = Math.max(0, Math.round(action.payload.sourceStartMs));
      const safeEnd = Math.max(
        safeStart + MIN_CLIP_DURATION_MS,
        Math.round(action.payload.sourceEndMs),
      );
      if (
        safeStart === loc.clip.sourceStartMs &&
        safeEnd === loc.clip.sourceEndMs
      ) {
        return;
      }

      pushHistorySnapshot(state, project);
      loc.clip.sourceStartMs = safeStart;
      loc.clip.sourceEndMs = safeEnd;
      loc.clip.timelineDurationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        Math.round((safeEnd - safeStart) / loc.clip.playbackSpeed),
      );
      reflowPrimaryVideoTrack(loc.track);
      recalculateTimelineDuration(project);
    },
    updateClipSpeed(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        speed: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const safeSpeed = Math.min(4, Math.max(0.25, action.payload.speed));
      if (safeSpeed === loc.clip.playbackSpeed) {
        return;
      }

      pushHistorySnapshot(state, project);
      const prevSpeed = loc.clip.playbackSpeed || 1;
      const speedRatio = prevSpeed / safeSpeed;
      const sourceSpanMs = Math.max(
        MIN_CLIP_DURATION_MS,
        loc.clip.sourceEndMs - loc.clip.sourceStartMs,
      );
      const nextDurationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        Math.round(sourceSpanMs / safeSpeed),
      );
      loc.clip.playbackSpeed = safeSpeed;
      loc.clip.speedRamp = 'none';
      loc.clip.timelineDurationMs = nextDurationMs;
      loc.clip.fadeInMs = Math.min(loc.clip.fadeInMs, nextDurationMs);
      loc.clip.fadeOutMs = Math.min(loc.clip.fadeOutMs, nextDurationMs);
      loc.clip.keyframes = loc.clip.keyframes.map(kf => ({
        ...kf,
        timeMs: Math.min(
          nextDurationMs,
          Math.max(0, Math.round(kf.timeMs * speedRatio)),
        ),
      }));
      resolveVideoTrackOverlaps(loc.track);
      recalculateTimelineDuration(project);
    },
    updateClipSpeedRamp(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        speedRamp: SpeedRampPresetId;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const avgSpeed = getSpeedRampAverageMultiplier(action.payload.speedRamp);
      pushHistorySnapshot(state, project);
      const prevSpeed = loc.clip.playbackSpeed || 1;
      const speedRatio = prevSpeed / avgSpeed;
      const sourceSpanMs = Math.max(
        MIN_CLIP_DURATION_MS,
        loc.clip.sourceEndMs - loc.clip.sourceStartMs,
      );
      const nextDurationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        Math.round(sourceSpanMs / avgSpeed),
      );
      loc.clip.speedRamp = action.payload.speedRamp;
      loc.clip.playbackSpeed = avgSpeed;
      loc.clip.timelineDurationMs = nextDurationMs;
      loc.clip.fadeInMs = Math.min(loc.clip.fadeInMs, nextDurationMs);
      loc.clip.fadeOutMs = Math.min(loc.clip.fadeOutMs, nextDurationMs);
      loc.clip.keyframes = loc.clip.keyframes.map(kf => ({
        ...kf,
        timeMs: Math.min(
          nextDurationMs,
          Math.max(0, Math.round(kf.timeMs * speedRatio)),
        ),
      }));
      resolveVideoTrackOverlaps(loc.track);
      recalculateTimelineDuration(project);
    },
    setAudioClipBeatMarkers(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        beatMarkersMs: number[];
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.beatMarkersMs = action.payload.beatMarkersMs
        .map(ms => Math.max(0, Math.round(ms)))
        .filter(ms => ms <= loc.clip.timelineDurationMs);
      project.updatedAt = Date.now();
    },
    freezeFrameAtPlayhead(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        playheadMs: number;
        freezeClipId?: string;
        freezeDurationMs?: number;
        frameThumbnailUri?: string | null;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked || loc.track.type !== 'video') {
        return;
      }
      const clip = loc.clip;
      const freezeDur = Math.max(
        MIN_CLIP_DURATION_MS,
        Math.round(action.payload.freezeDurationMs ?? 2500),
      );
      const localOffsetMs = Math.max(
        0,
        Math.min(clip.timelineDurationMs, Math.round(action.payload.playheadMs - clip.timelineStartMs)),
      );
      const thumb = action.payload.frameThumbnailUri ?? clip.thumbnailUri ?? null;
      const freezeClip: TimelineClip = {
        id: action.payload.freezeClipId ?? generateId('frz'),
        trackId: loc.track.id,
        type: 'image',
        mediaSourceUri: thumb ?? clip.mediaSourceUri,
        displayName: `Freeze · ${clip.displayName}`,
        thumbnailUri: thumb,
        timelineStartMs: clip.timelineStartMs + localOffsetMs,
        timelineDurationMs: freezeDur,
        sourceStartMs: 0,
        sourceEndMs: freezeDur,
        playbackSpeed: 1,
        speedRamp: 'none',
        volume: 0,
        isMuted: true,
        fadeInMs: 0,
        fadeOutMs: 0,
        opacity: clip.opacity,
        transform: JSON.parse(JSON.stringify(clip.transform)),
        colorGrading: clip.colorGrading
          ? { ...clip.colorGrading }
          : undefined,
        effects: clip.effects.map(e => ({
          ...e,
          id: generateId('fx'),
          params: { ...e.params },
        })),
        transitionIn: null,
        transitionOut: null,
        textStyle: null,
        keyframes: [],
      };

      pushHistorySnapshot(state, project);

      const canSplitAroundFreeze =
        localOffsetMs >= MIN_CLIP_DURATION_MS &&
        clip.timelineDurationMs - localOffsetMs >= MIN_CLIP_DURATION_MS;

      if (canSplitAroundFreeze) {
        const splitSourceMs =
          clip.sourceStartMs + Math.round(localOffsetMs * clip.playbackSpeed);
        const afterDurationMs = clip.timelineDurationMs - localOffsetMs;
        const afterClip: TimelineClip = {
          ...(JSON.parse(JSON.stringify(clip)) as TimelineClip),
          id: generateId('clip'),
          timelineStartMs: clip.timelineStartMs + localOffsetMs + freezeDur,
          timelineDurationMs: afterDurationMs,
          sourceStartMs: splitSourceMs,
          sourceEndMs: clip.sourceEndMs,
          transitionIn: null,
          keyframes: clip.keyframes
            .filter(kf => kf.timeMs >= localOffsetMs)
            .map(kf => ({
              ...kf,
              id: generateId('kf'),
              timeMs: kf.timeMs - localOffsetMs,
            })),
        };
        clip.timelineDurationMs = localOffsetMs;
        clip.sourceEndMs = splitSourceMs;
        clip.transitionOut = null;
        clip.keyframes = clip.keyframes.filter(kf => kf.timeMs <= localOffsetMs);
        loc.track.clips.splice(loc.clipIndex + 1, 0, freezeClip, afterClip);
      } else if (localOffsetMs < MIN_CLIP_DURATION_MS) {
        loc.track.clips.splice(loc.clipIndex, 0, freezeClip);
      } else {
        loc.track.clips.splice(loc.clipIndex + 1, 0, freezeClip);
      }

      reflowPrimaryVideoTrack(loc.track);
      recalculateTimelineDuration(project);
    },
    attachClipThumbnailUri(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        thumbnailUri: string;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project || !action.payload.thumbnailUri) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc) {
        return;
      }
      loc.clip.thumbnailUri = action.payload.thumbnailUri;
      if (loc.clip.type === 'image') {
        loc.clip.mediaSourceUri = action.payload.thumbnailUri;
      }
      project.updatedAt = Date.now();
    },
    updateClipVolume(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        volume: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `vol:${action.payload.clipId}`);
      loc.clip.volume = clampTrackVolume(action.payload.volume);
      loc.clip.isMuted = loc.clip.volume === 0;
      project.updatedAt = Date.now();
    },
    setClipTransition(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        transitionType: string;
        durationMs: number;
        applyToAll?: boolean;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const mainTrack = project.timeline.tracks.find(t => t.type === 'video');
      if (!mainTrack || mainTrack.isLocked || mainTrack.clips.length < 2) {
        return;
      }
      pushHistorySnapshot(state, project, `trn:${action.payload.clipId}`);
      const safeDuration = Math.min(
        2000,
        Math.max(200, Math.round(action.payload.durationMs)),
      );

      const targetClips = action.payload.applyToAll
        ? mainTrack.clips.slice(1)
        : mainTrack.clips.filter(clip => clip.id === action.payload.clipId);

      for (const clip of targetClips) {
        if (action.payload.transitionType === 'none') {
          clip.transitionIn = null;
        } else {
          clip.transitionIn = {
            id: generateId('trn'),
            type: action.payload.transitionType,
            durationMs: safeDuration,
          };
        }
      }
      project.updatedAt = Date.now();
    },
    toggleClipMute(
      state,
      action: PayloadAction<{ projectId: string; clipId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.isMuted = !loc.clip.isMuted;
      if (!loc.clip.isMuted && loc.clip.volume <= 0) {
        loc.clip.volume =
          loc.clip.type === 'audio'
            ? DEFAULT_AUDIO_TRACK_VOLUME
            : DEFAULT_VIDEO_TRACK_VOLUME;
      }
      project.updatedAt = Date.now();
    },
    rotateClipBy90(
      state,
      action: PayloadAction<{ projectId: string; clipId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.transform.rotationDeg =
        (loc.clip.transform.rotationDeg + 90) % 360;
      project.updatedAt = Date.now();
    },
    setClipVisualTreatment(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        category: 'filter' | 'effect' | 'audiofx';
        presetId: string;
        intensity?: number;
        applyToAllClips?: boolean;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(
        state,
        project,
        `fx:${action.payload.clipId}:${action.payload.category}`,
      );
      const prefix = `${action.payload.category}:`;
      const safeIntensity = Math.min(
        1,
        Math.max(0, action.payload.intensity ?? 1),
      );
      const targets = action.payload.applyToAllClips
        ? loc.track.clips
        : [loc.clip];

      for (const targetClip of targets) {
        targetClip.effects = targetClip.effects.filter(
          effect => !effect.type.startsWith(prefix),
        );
        if (action.payload.presetId !== 'none') {
          targetClip.effects.push({
            id: generateId(action.payload.category),
            type: `${prefix}${action.payload.presetId}`,
            intensity: safeIntensity,
            params: { preset: action.payload.presetId },
          });
        }
      }
      project.updatedAt = Date.now();
    },
    duplicateClip(
      state,
      action: PayloadAction<{ projectId: string; clipId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      const copy: TimelineClip = {
        ...(JSON.parse(JSON.stringify(loc.clip)) as TimelineClip),
        id: generateId('clip'),
        transitionIn: null,
        timelineStartMs:
          loc.clip.timelineStartMs + loc.clip.timelineDurationMs,
      };
      loc.track.clips.splice(loc.clipIndex + 1, 0, copy);
      resolveVideoTrackOverlaps(loc.track);
      recalculateTimelineDuration(project);
    },
    pasteClipAtPlayhead(
      state,
      action: PayloadAction<{
        projectId: string;
        clip: TimelineClip;
        playheadMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const source = action.payload.clip;
      const targetType: TimelineTrack['type'] =
        source.type === 'audio'
          ? 'audio'
          : source.type === 'text'
            ? 'text'
            : source.type === 'sticker'
              ? 'overlay'
              : project.timeline.tracks.find(t => t.id === source.trackId)
                  ?.type ?? 'video';
      const defaultName =
        targetType === 'audio'
          ? 'Audio'
          : targetType === 'text'
            ? 'Text & Subtitles'
            : targetType === 'overlay'
              ? 'Overlay / PIP'
              : 'Main Video';
      const track = findOrCreateTrack(project, targetType, defaultName);
      if (track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      const startMs = Math.max(0, Math.round(action.payload.playheadMs));
      const pasted: TimelineClip = {
        ...(JSON.parse(JSON.stringify(source)) as TimelineClip),
        id: generateId('clip'),
        trackId: track.id,
        timelineStartMs: startMs,
        transitionIn: null,
        transitionOut: null,
        keyframes: source.keyframes.map(kf => ({ ...kf, id: generateId('kf') })),
      };
      track.clips.push(pasted);
      if (track.type === 'video') {
        resolveVideoTrackOverlaps(track);
      }
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    deleteClip(
      state,
      action: PayloadAction<{ projectId: string; clipId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.track.clips.splice(loc.clipIndex, 1);

      // Prune empty secondary audio tracks (keep primary audio track intact)
      if (loc.track.type === 'audio' && loc.track.clips.length === 0) {
        const audioTracks = project.timeline.tracks.filter(
          t => t.type === 'audio',
        );
        if (audioTracks.length > 1 && audioTracks[0]?.id !== loc.track.id) {
          project.timeline.tracks = project.timeline.tracks.filter(
            t => t.id !== loc.track.id,
          );
        }
      }

      reflowPrimaryVideoTrack(loc.track);
      recalculateTimelineDuration(project);
    },
    reorderVideoClip(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        direction: 'left' | 'right';
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const mainTrack = project.timeline.tracks.find(t => t.type === 'video');
      if (!mainTrack || mainTrack.isLocked || mainTrack.clips.length < 2) {
        return;
      }
      const index = mainTrack.clips.findIndex(
        c => c.id === action.payload.clipId,
      );
      if (index === -1) {
        return;
      }
      const targetIndex =
        action.payload.direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= mainTrack.clips.length) {
        return;
      }
      pushHistorySnapshot(state, project);
      const [moved] = mainTrack.clips.splice(index, 1);
      if (moved) {
        mainTrack.clips.splice(targetIndex, 0, moved);
      }
      reflowPrimaryVideoTrack(mainTrack);
      recalculateTimelineDuration(project);
    },
    repositionClipStart(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        timelineStartMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const videoEndMs = getVideoTimelineEndMs(project);
      let clampedStart = Math.max(0, Math.round(action.payload.timelineStartMs));
      if (loc.track.type === 'audio' && videoEndMs > 0) {
        const minDur = Math.min(MIN_CLIP_DURATION_MS, videoEndMs);
        clampedStart = Math.min(clampedStart, Math.max(0, videoEndMs - minDur));
      }
      if (clampedStart === loc.clip.timelineStartMs) {
        return;
      }
      pushHistorySnapshot(state, project, `move:${action.payload.clipId}`);
      loc.clip.timelineStartMs = clampedStart;
      if (loc.track.type === 'video') {
        resolveVideoTrackOverlaps(loc.track);
      } else if (loc.track.type === 'audio' && videoEndMs > 0) {
        clampAudioClipToVideoBounds(loc.clip, videoEndMs);
      }
      recalculateTimelineDuration(project);
    },
    addTextOverlay(
      state,
      action: PayloadAction<{
        projectId: string;
        content: string;
        startMs: number;
        durationMs?: number;
        color?: string;
        isCaption?: boolean;
        fontFamily?: string;
        animation?: string;
        fontSize?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      const trimmed = action.payload.content.trim();
      if (!project || !trimmed) {
        return;
      }
      pushHistorySnapshot(state, project);
      const textTrack = findOrCreateTrack(project, 'text', 'Text & Subtitles');
      const durationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        action.payload.durationMs ?? 3000,
      );
      const startMs = Math.max(0, Math.round(action.payload.startMs));

      textTrack.clips.push({
        id: generateId(action.payload.isCaption ? 'cap' : 'txt'),
        trackId: textTrack.id,
        type: 'text',
        mediaSourceUri: null,
        displayName: trimmed,
        thumbnailUri: null,
        timelineStartMs: startMs,
        timelineDurationMs: durationMs,
        sourceStartMs: 0,
        sourceEndMs: durationMs,
        playbackSpeed: 1,
        volume: 0,
        isMuted: true,
        fadeInMs: 0,
        fadeOutMs: 0,
        opacity: 1,
        transform: {
          position: { x: 0, y: action.payload.isCaption ? 0.34 : 0 },
          scale: 1,
          rotationDeg: 0,
        },
        effects: [],
        transitionIn: null,
        transitionOut: null,
        textStyle: {
          content: trimmed,
          fontFamily: action.payload.fontFamily ?? 'System',
          fontSize: Math.max(
            10,
            Math.min(
              72,
              Math.round(
                action.payload.fontSize ?? (action.payload.isCaption ? 16 : 24),
              ),
            ),
          ),
          color: action.payload.color ?? '#FFFFFF',
          isBold: !action.payload.isCaption,
          isItalic: false,
          backgroundColor: action.payload.isCaption
            ? 'rgba(20, 21, 23, 0.86)'
            : undefined,
          strokeColor: undefined,
          strokeWidth: 0,
          alignment: 'center',
          animation: action.payload.animation ?? 'none',
        },
        keyframes: [],
      });
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    updateTextOverlayClip(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        textStyle?: Partial<NonNullable<TimelineClip['textStyle']>>;
        position?: Partial<Vec2>;
        rotationDeg?: number;
        timelineStartMs?: number;
        timelineDurationMs?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || !loc.clip.textStyle || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `txt:${action.payload.clipId}`);

      if (action.payload.textStyle) {
        loc.clip.textStyle = {
          ...loc.clip.textStyle,
          ...action.payload.textStyle,
        };
        if (action.payload.textStyle.content !== undefined) {
          loc.clip.displayName =
            action.payload.textStyle.content.trim() || 'Text';
        }
      }
      if (action.payload.position) {
        const nextX =
          action.payload.position.x ?? loc.clip.transform.position.x;
        const nextY =
          action.payload.position.y ?? loc.clip.transform.position.y;
        loc.clip.transform.position = {
          x: Number(Math.max(-0.65, Math.min(0.65, nextX)).toFixed(3)),
          y: Number(Math.max(-0.65, Math.min(0.65, nextY)).toFixed(3)),
        };
      }
      if (action.payload.rotationDeg !== undefined) {
        const raw = Math.round(action.payload.rotationDeg);
        const norm360 = ((raw % 360) + 360) % 360;
        loc.clip.transform.rotationDeg = norm360 === 360 ? 0 : norm360;
      }
      if (action.payload.timelineStartMs !== undefined) {
        loc.clip.timelineStartMs = Math.max(
          0,
          Math.round(action.payload.timelineStartMs),
        );
      }
      if (action.payload.timelineDurationMs !== undefined) {
        loc.clip.timelineDurationMs = Math.max(
          MIN_CLIP_DURATION_MS,
          Math.round(action.payload.timelineDurationMs),
        );
        loc.clip.sourceEndMs = loc.clip.timelineDurationMs;
      }
      recalculateTimelineDuration(project);
    },
    addStickerOverlay(
      state,
      action: PayloadAction<{
        projectId: string;
        label: string;
        startMs: number;
        durationMs?: number;
        category?: StickerCategory;
        motion?: StickerMotion;
        backgroundColor?: string;
        mediaSourceUri?: string | null;
        thumbnailUri?: string | null;
        position?: Vec2;
        scale?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      pushHistorySnapshot(state, project);
      const overlayTrack = findOrCreateTrack(
        project,
        'overlay',
        'Overlay / PIP',
      );
      const durationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        action.payload.durationMs ?? 3000,
      );
      const startMs = Math.max(0, Math.round(action.payload.startMs));
      const isCustomImage =
        action.payload.category === 'custom' &&
        Boolean(action.payload.mediaSourceUri || action.payload.thumbnailUri);

      overlayTrack.clips.push({
        id: generateId(isCustomImage ? 'pip' : 'stk'),
        trackId: overlayTrack.id,
        type: isCustomImage ? 'image' : 'sticker',
        mediaSourceUri: action.payload.mediaSourceUri ?? null,
        displayName: action.payload.label,
        thumbnailUri:
          action.payload.thumbnailUri ?? action.payload.mediaSourceUri ?? null,
        timelineStartMs: startMs,
        timelineDurationMs: durationMs,
        sourceStartMs: 0,
        sourceEndMs: durationMs,
        playbackSpeed: 1,
        volume: 0,
        isMuted: true,
        fadeInMs: 0,
        fadeOutMs: 0,
        opacity: 1,
        transform: {
          position: action.payload.position ?? { x: 0.22, y: -0.22 },
          scale: action.payload.scale ?? (isCustomImage ? 0.42 : 1),
          rotationDeg: 0,
        },
        stickerCategory: action.payload.category ?? 'animated',
        stickerMotion: action.payload.motion ?? 'none',
        effects: [],
        transitionIn: null,
        transitionOut: null,
        textStyle: isCustomImage
          ? null
          : {
              content: action.payload.label,
              fontFamily: 'System',
              fontSize: action.payload.category === 'emoji' ? 28 : 13,
              color: '#FFFFFF',
              backgroundColor:
                action.payload.backgroundColor ??
                (action.payload.category === 'emoji' ? 'transparent' : '#005C55'),
              alignment: 'center',
            },
        keyframes: [],
      });
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    addAudioTrackClip(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId?: string;
        title: string;
        startMs: number;
        durationMs: number;
        sourceUri?: string | null;
        sourceStartMs?: number;
        sourceEndMs?: number;
        layerIndex?: number;
        volume?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      pushHistorySnapshot(state, project);
      const requestedLayer = Math.max(0, Math.min(2, action.payload.layerIndex ?? 0));
      const existingAudioTracks = project.timeline.tracks.filter(
        t => t.type === 'audio',
      );
      let audioTrack = existingAudioTracks[requestedLayer];
      if (!audioTrack) {
        if (requestedLayer === 0) {
          audioTrack = findOrCreateTrack(project, 'audio', 'Audio');
        } else {
          const newTrack = {
            id: generateId('trk_audio'),
            type: 'audio' as const,
            name: `Audio ${requestedLayer + 1}`,
            order: project.timeline.tracks.length,
            isMuted: false,
            isLocked: false,
            clips: [],
          };
          project.timeline.tracks.push(newTrack);
          audioTrack = newTrack;
        }
      }
      const safeSourceStart = Math.max(
        0,
        Math.round(action.payload.sourceStartMs ?? 0),
      );
      const rawSpan =
        action.payload.sourceEndMs !== undefined
          ? action.payload.sourceEndMs - safeSourceStart
          : action.payload.durationMs;
      const requestedDurationMs = Math.max(
        MIN_CLIP_DURATION_MS,
        Math.round(rawSpan),
      );
      const videoEndMs = getVideoTimelineEndMs(project);
      let startMs = Math.max(0, Math.round(action.payload.startMs));
      let durationMs = requestedDurationMs;

      // Automatically fit the added audio clip inside the video track's timeline
      // bounds so adding audio never expands or bloats the overall timeline.
      if (videoEndMs > 0) {
        const minDur = Math.min(MIN_CLIP_DURATION_MS, videoEndMs);
        if (startMs >= videoEndMs) {
          startMs = 0;
        } else if (startMs > videoEndMs - minDur) {
          startMs = Math.max(0, videoEndMs - minDur);
        }
        const availableMs = Math.max(minDur, videoEndMs - startMs);
        durationMs = Math.min(requestedDurationMs, availableMs);
      }

      const safeSourceEnd = safeSourceStart + durationMs;
      const defaultFadeMs = Math.min(400, Math.floor(durationMs / 2));

      const defaultAudioVolume = clampTrackVolume(
        action.payload.volume ?? DEFAULT_AUDIO_TRACK_VOLUME,
      );

      audioTrack.clips.push({
        id: action.payload.clipId ?? generateId('aud'),
        trackId: audioTrack.id,
        type: 'audio',
        mediaSourceUri: action.payload.sourceUri ?? null,
        displayName: action.payload.title,
        thumbnailUri: null,
        timelineStartMs: startMs,
        timelineDurationMs: durationMs,
        sourceStartMs: safeSourceStart,
        sourceEndMs: safeSourceEnd,
        playbackSpeed: 1,
        volume: defaultAudioVolume,
        isMuted: defaultAudioVolume === 0,
        fadeInMs: defaultFadeMs,
        fadeOutMs: defaultFadeMs,
        opacity: 1,
        transform: { position: { x: 0, y: 0 }, scale: 1, rotationDeg: 0 },
        effects: [],
        transitionIn: null,
        transitionOut: null,
        textStyle: null,
        keyframes: [],
      });
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    attachClipMediaSourceUri(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        sourceUri: string;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project || !action.payload.sourceUri) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc) {
        return;
      }
      loc.clip.mediaSourceUri = action.payload.sourceUri;
      project.updatedAt = Date.now();
    },
    setAllVideoAudioMuted(
      state,
      action: PayloadAction<{ projectId: string; muted: boolean }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const videoTrack = project.timeline.tracks.find(t => t.type === 'video');
      if (!videoTrack || videoTrack.clips.length === 0) {
        return;
      }
      pushHistorySnapshot(state, project);
      for (const clip of videoTrack.clips) {
        clip.isMuted = action.payload.muted;
        if (!action.payload.muted && clip.volume <= 0) {
          clip.volume = 1;
        }
      }
      project.updatedAt = Date.now();
    },
    setAllVideoAudioVolume(
      state,
      action: PayloadAction<{ projectId: string; volume: number }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const videoTrack = project.timeline.tracks.find(t => t.type === 'video');
      if (!videoTrack || videoTrack.clips.length === 0) {
        return;
      }
      const clampedVol = clampTrackVolume(action.payload.volume);
      pushHistorySnapshot(state, project, 'orig_audio_vol');
      for (const clip of videoTrack.clips) {
        clip.volume = clampedVol;
        clip.isMuted = clampedVol === 0;
      }
      project.updatedAt = Date.now();
    },
    syncAllTrackVolumes(
      state,
      action: PayloadAction<{ projectId: string; volume: number }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const clampedVol = clampTrackVolume(action.payload.volume);
      pushHistorySnapshot(state, project, 'sync_track_vol');
      for (const track of project.timeline.tracks) {
        if (track.isLocked || (track.type !== 'video' && track.type !== 'audio')) {
          continue;
        }
        for (const clip of track.clips) {
          clip.volume = clampedVol;
          clip.isMuted = clampedVol === 0;
        }
      }
      project.updatedAt = Date.now();
    },
    updateAudioClipSettings(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        volume?: number;
        isMuted?: boolean;
        fadeInMs?: number;
        fadeOutMs?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `aud:${action.payload.clipId}`);
      if (action.payload.volume !== undefined) {
        loc.clip.volume = clampTrackVolume(action.payload.volume);
        loc.clip.isMuted = loc.clip.volume === 0;
      }
      if (action.payload.isMuted !== undefined) {
        loc.clip.isMuted = action.payload.isMuted;
        if (!action.payload.isMuted && loc.clip.volume <= 0) {
          loc.clip.volume =
            loc.clip.type === 'audio'
              ? DEFAULT_AUDIO_TRACK_VOLUME
              : DEFAULT_VIDEO_TRACK_VOLUME;
        }
      }
      if (action.payload.fadeInMs !== undefined) {
        loc.clip.fadeInMs = Math.max(
          0,
          Math.min(loc.clip.timelineDurationMs, Math.round(action.payload.fadeInMs)),
        );
      }
      if (action.payload.fadeOutMs !== undefined) {
        loc.clip.fadeOutMs = Math.max(
          0,
          Math.min(loc.clip.timelineDurationMs, Math.round(action.payload.fadeOutMs)),
        );
      }
      project.updatedAt = Date.now();
    },
    syncAudioClipOffset(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        timelineStartMs: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const videoEndMs = getVideoTimelineEndMs(project);
      let clampedStart = Math.max(0, Math.round(action.payload.timelineStartMs));
      if (loc.track.type === 'audio' && videoEndMs > 0) {
        const minDur = Math.min(MIN_CLIP_DURATION_MS, videoEndMs);
        clampedStart = Math.min(clampedStart, Math.max(0, videoEndMs - minDur));
      }
      if (clampedStart === loc.clip.timelineStartMs) {
        return;
      }
      pushHistorySnapshot(state, project, `sync:${action.payload.clipId}`);
      loc.clip.timelineStartMs = clampedStart;
      if (loc.track.type === 'audio' && videoEndMs > 0) {
        clampAudioClipToVideoBounds(loc.clip, videoEndMs);
      }
      recalculateTimelineDuration(project);
    },
    extractAudioFromVideoClip(
      state,
      action: PayloadAction<{
        projectId: string;
        videoClipId: string;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.videoClipId);
      if (!loc || loc.clip.type !== 'video') {
        return;
      }
      pushHistorySnapshot(state, project);
      const audioTrack = findOrCreateTrack(project, 'audio', 'Audio');
      loc.clip.isMuted = true;
      audioTrack.clips.push({
        id: generateId('aud_ext'),
        trackId: audioTrack.id,
        type: 'audio',
        mediaSourceUri: loc.clip.mediaSourceUri,
        displayName: `${loc.clip.displayName} (Audio)`,
        thumbnailUri: null,
        timelineStartMs: loc.clip.timelineStartMs,
        timelineDurationMs: loc.clip.timelineDurationMs,
        sourceStartMs: loc.clip.sourceStartMs,
        sourceEndMs: loc.clip.sourceEndMs,
        playbackSpeed: loc.clip.playbackSpeed,
        volume: DEFAULT_AUDIO_TRACK_VOLUME,
        isMuted: false,
        fadeInMs: 0,
        fadeOutMs: 0,
        opacity: 1,
        transform: { position: { x: 0, y: 0 }, scale: 1, rotationDeg: 0 },
        effects: [],
        transitionIn: null,
        transitionOut: null,
        textStyle: null,
        keyframes: [],
      });
      project.status = 'active';
      recalculateTimelineDuration(project);
    },
    setActiveProject(state, action: PayloadAction<string | null>) {
      state.activeProjectId = action.payload;
    },
    markProjectExported(state, action: PayloadAction<{ projectId: string }>) {
      const target = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (target) {
        target.status = 'exported';
        target.updatedAt = Date.now();
      }
    },
    renameProject(
      state,
      action: PayloadAction<{ projectId: string; name: string }>,
    ) {
      const trimmed = action.payload.name.trim();
      if (!trimmed) {
        return;
      }
      const target = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (target) {
        target.name = trimmed;
        target.updatedAt = Date.now();
      }
    },
    duplicateProject(state, action: PayloadAction<{ projectId: string }>) {
      const source = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (!source) {
        return;
      }
      const copy = cloneProjectAsDuplicate(source);
      state.items.unshift(copy);
      state.historyByProjectId[copy.id] = { past: [], future: [] };
    },
    deleteProject(state, action: PayloadAction<{ projectId: string }>) {
      state.items = state.items.filter(
        project => project.id !== action.payload.projectId,
      );
      delete state.historyByProjectId[action.payload.projectId];
      if (state.activeProjectId === action.payload.projectId) {
        state.activeProjectId = null;
      }
    },
    updateProjectAspectRatio(
      state,
      action: PayloadAction<{
        projectId: string;
        aspectRatio: AspectRatioPreset;
        canvasWidth: number;
        canvasHeight: number;
      }>,
    ) {
      const target = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (target) {
        target.aspectRatio = action.payload.aspectRatio;
        target.canvasWidth = action.payload.canvasWidth;
        target.canvasHeight = action.payload.canvasHeight;
        target.updatedAt = Date.now();
      }
    },
    updateProjectFrameRate(
      state,
      action: PayloadAction<{ projectId: string; frameRate: 30 | 60 }>,
    ) {
      const target = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (target) {
        target.frameRate = action.payload.frameRate;
        target.updatedAt = Date.now();
      }
    },
    toggleClipFlip(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        axis: 'horizontal' | 'vertical';
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      if (action.payload.axis === 'horizontal') {
        loc.clip.transform.flipH = !loc.clip.transform.flipH;
      } else {
        loc.clip.transform.flipV = !loc.clip.transform.flipV;
      }
      project.updatedAt = Date.now();
    },
    updateClipScale(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        scale: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const clamped = Math.max(
        0.2,
        Math.min(4.0, Number(action.payload.scale.toFixed(2))),
      );
      pushHistorySnapshot(state, project, `scale:${action.payload.clipId}`);
      const prevScale = loc.clip.transform.scale || 1;
      const ratio = prevScale > 0 ? clamped / prevScale : 1;
      loc.clip.transform.scale = clamped;
      if (
        loc.clip.transform.scaleX !== undefined ||
        loc.clip.transform.scaleY !== undefined
      ) {
        loc.clip.transform.scaleX = Number(
          Math.max(
            0.2,
            Math.min(4.0, (loc.clip.transform.scaleX ?? prevScale) * ratio),
          ).toFixed(2),
        );
        loc.clip.transform.scaleY = Number(
          Math.max(
            0.2,
            Math.min(4.0, (loc.clip.transform.scaleY ?? prevScale) * ratio),
          ).toFixed(2),
        );
      }
      project.updatedAt = Date.now();
    },
    updateClipPosition(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        position: Partial<Vec2>;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `pos:${action.payload.clipId}`);
      const nextX =
        action.payload.position.x ?? loc.clip.transform.position.x;
      const nextY =
        action.payload.position.y ?? loc.clip.transform.position.y;
      loc.clip.transform.position = {
        x: Number(Math.max(-0.65, Math.min(0.65, nextX)).toFixed(3)),
        y: Number(Math.max(-0.65, Math.min(0.65, nextY)).toFixed(3)),
      };
      project.updatedAt = Date.now();
    },
    updateClipTransform(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        position?: Vec2;
        scale?: number;
        scaleX?: number;
        scaleY?: number;
        rotationDeg?: number;
        boxWidthNorm?: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `xform:${action.payload.clipId}`);
      if (action.payload.position) {
        const nextX =
          action.payload.position.x ?? loc.clip.transform.position.x;
        const nextY =
          action.payload.position.y ?? loc.clip.transform.position.y;
        loc.clip.transform.position = {
          x: Number(Math.max(-0.65, Math.min(0.65, nextX)).toFixed(3)),
          y: Number(Math.max(-0.65, Math.min(0.65, nextY)).toFixed(3)),
        };
      }
      if (
        action.payload.scaleX !== undefined ||
        action.payload.scaleY !== undefined
      ) {
        const nextSX = Number(
          Math.max(
            0.2,
            Math.min(
              4.0,
              action.payload.scaleX ??
                loc.clip.transform.scaleX ??
                loc.clip.transform.scale ??
                1,
            ),
          ).toFixed(2),
        );
        const nextSY = Number(
          Math.max(
            0.2,
            Math.min(
              4.0,
              action.payload.scaleY ??
                loc.clip.transform.scaleY ??
                loc.clip.transform.scale ??
                1,
            ),
          ).toFixed(2),
        );
        loc.clip.transform.scaleX = nextSX;
        loc.clip.transform.scaleY = nextSY;
        loc.clip.transform.scale =
          action.payload.scale !== undefined
            ? Number(
                Math.max(0.2, Math.min(4.0, action.payload.scale)).toFixed(2),
              )
            : Number(((nextSX + nextSY) / 2).toFixed(2));
      } else if (action.payload.scale !== undefined) {
        const uniform = Number(
          Math.max(0.2, Math.min(4.0, action.payload.scale)).toFixed(2),
        );
        loc.clip.transform.scale = uniform;
        loc.clip.transform.scaleX = uniform;
        loc.clip.transform.scaleY = uniform;
      }
      if (action.payload.rotationDeg !== undefined) {
        const raw = Math.round(action.payload.rotationDeg);
        const norm360 = ((raw % 360) + 360) % 360;
        loc.clip.transform.rotationDeg = norm360 === 360 ? 0 : norm360;
      }
      if (action.payload.boxWidthNorm !== undefined && loc.clip.textStyle) {
        loc.clip.textStyle.boxWidthNorm = Number(
          Math.max(0.22, Math.min(0.95, action.payload.boxWidthNorm)).toFixed(
            2,
          ),
        );
      }
      project.updatedAt = Date.now();
    },
    updateClipCrop(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        cropPreset: CropPreset;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.transform.cropPreset = action.payload.cropPreset;
      project.updatedAt = Date.now();
    },
    toggleClipReverse(
      state,
      action: PayloadAction<{ projectId: string; clipId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.isReversed = !loc.clip.isReversed;
      project.updatedAt = Date.now();
    },
    updateClipOpacity(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        opacity: number;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      const clamped = Math.max(0, Math.min(1, Number(action.payload.opacity.toFixed(2))));
      pushHistorySnapshot(state, project, `opacity:${action.payload.clipId}`);
      loc.clip.opacity = clamped;
      project.updatedAt = Date.now();
    },
    updateClipColorGrading(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        patch: Partial<ColorGradingSettings>;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `grade:${action.payload.clipId}`);
      const current: ColorGradingSettings = loc.clip.colorGrading ?? {
        exposure: 0,
        contrast: 0,
        saturation: 0,
        warmth: 0,
      };
      loc.clip.colorGrading = {
        exposure: Math.max(-1, Math.min(1, action.payload.patch.exposure ?? current.exposure)),
        contrast: Math.max(-1, Math.min(1, action.payload.patch.contrast ?? current.contrast)),
        saturation: Math.max(-1, Math.min(1, action.payload.patch.saturation ?? current.saturation)),
        warmth: Math.max(-1, Math.min(1, action.payload.patch.warmth ?? current.warmth)),
      };
      project.updatedAt = Date.now();
    },
    updateClipAnimation(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        patch: Partial<ClipAnimation>;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `anim:${action.payload.clipId}`);
      loc.clip.animation = {
        ...(loc.clip.animation ?? { durationMs: 600 }),
        ...action.payload.patch,
      };
      project.updatedAt = Date.now();
    },
    upsertClipKeyframe(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        timeMs: number;
        property: KeyframeProperty;
        value: number;
        easing?: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      const localTimeMs = Math.max(
        0,
        Math.min(loc.clip.timelineDurationMs, Math.round(action.payload.timeMs)),
      );
      const existing = loc.clip.keyframes.find(
        kf =>
          kf.property === action.payload.property &&
          Math.abs(kf.timeMs - localTimeMs) < 120,
      );
      if (existing) {
        existing.timeMs = localTimeMs;
        existing.value = action.payload.value;
        existing.easing = action.payload.easing ?? existing.easing;
      } else {
        loc.clip.keyframes.push({
          id: generateId('kf'),
          timeMs: localTimeMs,
          property: action.payload.property,
          value: action.payload.value,
          easing: action.payload.easing ?? 'easeInOut',
        });
        loc.clip.keyframes.sort((a, b) => a.timeMs - b.timeMs);
      }
      project.updatedAt = Date.now();
    },
    removeClipKeyframe(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        keyframeId: string;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project);
      loc.clip.keyframes = loc.clip.keyframes.filter(
        kf => kf.id !== action.payload.keyframeId,
      );
      project.updatedAt = Date.now();
    },
    updateClipMask(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        mask: ClipMask;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `mask:${action.payload.clipId}`);
      loc.clip.mask = {
        shape: action.payload.mask.shape,
        size: Math.max(0.3, Math.min(1, action.payload.mask.size)),
        feather: Math.max(0, Math.min(1, action.payload.mask.feather)),
      };
      project.updatedAt = Date.now();
    },
    updateClipChromaKey(
      state,
      action: PayloadAction<{
        projectId: string;
        clipId: string;
        chromaKey: ClipChromaKey;
      }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      if (!project) {
        return;
      }
      const loc = findClipLocation(project, action.payload.clipId);
      if (!loc || loc.track.isLocked) {
        return;
      }
      pushHistorySnapshot(state, project, `chroma:${action.payload.clipId}`);
      loc.clip.chromaKey = {
        enabled: action.payload.chromaKey.enabled,
        keyColor: action.payload.chromaKey.keyColor,
        sensitivity: Math.max(0, Math.min(1, action.payload.chromaKey.sensitivity)),
        spillSuppression: Math.max(
          0,
          Math.min(1, action.payload.chromaKey.spillSuppression),
        ),
      };
      project.updatedAt = Date.now();
    },
    updateProjectCanvasBackground(
      state,
      action: PayloadAction<{
        projectId: string;
        canvasBackground: CanvasBackground;
      }>,
    ) {
      const target = state.items.find(
        project => project.id === action.payload.projectId,
      );
      if (target) {
        target.canvasBackground = action.payload.canvasBackground;
        target.updatedAt = Date.now();
      }
    },
    toggleTrackVisibility(
      state,
      action: PayloadAction<{ projectId: string; trackId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      const track = project?.timeline.tracks.find(
        t => t.id === action.payload.trackId,
      );
      if (!project || !track) {
        return;
      }
      pushHistorySnapshot(state, project);
      track.isHidden = !track.isHidden;
      project.updatedAt = Date.now();
    },
    toggleTrackLock(
      state,
      action: PayloadAction<{ projectId: string; trackId: string }>,
    ) {
      const project = state.items.find(p => p.id === action.payload.projectId);
      const track = project?.timeline.tracks.find(
        t => t.id === action.payload.trackId,
      );
      if (!project || !track) {
        return;
      }
      pushHistorySnapshot(state, project);
      track.isLocked = !track.isLocked;
      project.updatedAt = Date.now();
    },
    undoTimeline(state, action: PayloadAction<{ projectId: string }>) {
      lastHistoryBurst = null;
      const project = state.items.find(p => p.id === action.payload.projectId);
      const history = state.historyByProjectId[action.payload.projectId];
      if (!project || !history || history.past.length === 0) {
        return;
      }
      const previous = history.past.pop();
      if (!previous) {
        return;
      }
      history.future.unshift(project.timeline);
      if (history.future.length > MAX_HISTORY_DEPTH) {
        history.future.pop();
      }
      project.timeline = previous;
      project.durationMs = previous.durationMs;
      project.updatedAt = Date.now();
    },
    redoTimeline(state, action: PayloadAction<{ projectId: string }>) {
      lastHistoryBurst = null;
      const project = state.items.find(p => p.id === action.payload.projectId);
      const history = state.historyByProjectId[action.payload.projectId];
      if (!project || !history || history.future.length === 0) {
        return;
      }
      const next = history.future.shift();
      if (!next) {
        return;
      }
      history.past.push(project.timeline);
      if (history.past.length > MAX_HISTORY_DEPTH) {
        history.past.shift();
      }
      project.timeline = next;
      project.durationMs = next.durationMs;
      project.updatedAt = Date.now();
    },
    hydrateProjects(state, action: PayloadAction<Project[]>) {
      const existingIds = new Set(state.items.map(project => project.id));
      const merged: Project[] = [...state.items];
      for (const project of action.payload) {
        if (
          project &&
          typeof project.id === 'string' &&
          project.timeline &&
          Array.isArray(project.timeline.tracks) &&
          !existingIds.has(project.id)
        ) {
          // Normalize previously saved projects so audio clips stay fitted within
          // video timeline dimensions on reopen.
          const normalized = JSON.parse(JSON.stringify(project)) as Project;
          const preservedUpdatedAt = normalized.updatedAt;
          recalculateTimelineDuration(normalized);
          normalized.updatedAt = preservedUpdatedAt;
          merged.push(normalized);
          existingIds.add(project.id);
        }
      }
      state.items = merged;
      for (const project of merged) {
        if (!state.historyByProjectId[project.id]) {
          state.historyByProjectId[project.id] = { past: [], future: [] };
        }
      }
    },
  },
});

export const {
  createProject,
  createProjectFromMedia,
  appendMediaToProject,
  splitClipAtPlayhead,
  trimClip,
  setClipTrimRange,
  updateClipSpeed,
  updateClipSpeedRamp,
  setAudioClipBeatMarkers,
  freezeFrameAtPlayhead,
  attachClipThumbnailUri,
  updateClipVolume,
  toggleClipMute,
  rotateClipBy90,
  setClipVisualTreatment,
  setClipTransition,
  duplicateClip,
  pasteClipAtPlayhead,
  deleteClip,
  reorderVideoClip,
  repositionClipStart,
  addTextOverlay,
  updateTextOverlayClip,
  addStickerOverlay,
  addAudioTrackClip,
  attachClipMediaSourceUri,
  setAllVideoAudioMuted,
  setAllVideoAudioVolume,
  syncAllTrackVolumes,
  updateAudioClipSettings,
  syncAudioClipOffset,
  extractAudioFromVideoClip,
  setActiveProject,
  markProjectExported,
  renameProject,
  duplicateProject,
  deleteProject,
  updateProjectAspectRatio,
  updateProjectFrameRate,
  toggleClipFlip,
  updateClipScale,
  updateClipPosition,
  updateClipTransform,
  updateClipCrop,
  toggleClipReverse,
  updateClipOpacity,
  updateClipColorGrading,
  updateClipAnimation,
  upsertClipKeyframe,
  removeClipKeyframe,
  updateClipMask,
  updateClipChromaKey,
  updateProjectCanvasBackground,
  toggleTrackVisibility,
  toggleTrackLock,
  undoTimeline,
  redoTimeline,
  hydrateProjects,
} = projectsSlice.actions;

export const projectsReducer = projectsSlice.reducer;
