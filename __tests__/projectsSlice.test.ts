import {
  addAudioTrackClip,
  addTextOverlay,
  createProject,
  createProjectFromMedia,
  deleteClip,
  deleteProject,
  duplicateProject,
  pasteClipAtPlayhead,
  projectsReducer,
  renameProject,
  reorderVideoClip,
  repositionClipStart,
  rotateClipBy90,
  setClipTransition,
  splitClipAtPlayhead,
  toggleTrackLock,
  trimClip,
  undoTimeline,
  updateClipSpeed,
  upsertClipKeyframe,
} from '../src/store/slices/projectsSlice';
import {
  evaluateClipKeyframes,
  formatDuration,
  formatLastModified,
} from '../src/utils';

describe('projectsSlice', () => {
  it('creates, renames, duplicates, and deletes projects', () => {
    let state = projectsReducer(undefined, { type: '@@INIT' });
    expect(state.items).toHaveLength(0);

    const createAction = createProject({
      name: 'Travel Reel',
      aspectRatio: '9:16',
      frameRate: 60,
    });
    state = projectsReducer(state, createAction);
    expect(state.items).toHaveLength(1);
    const created = state.items[0];
    expect(created).toBeDefined();
    expect(created?.name).toBe('Travel Reel');
    expect(created?.canvasWidth).toBe(1080);
    expect(created?.canvasHeight).toBe(1920);
    expect(created?.frameRate).toBe(60);

    state = projectsReducer(
      state,
      renameProject({ projectId: created!.id, name: 'Summer Cut' }),
    );
    expect(state.items[0]?.name).toBe('Summer Cut');

    state = projectsReducer(
      state,
      duplicateProject({ projectId: created!.id }),
    );
    expect(state.items).toHaveLength(2);
    expect(state.items[0]?.name).toBe('Summer Cut (Copy)');
    expect(state.items[0]?.id).not.toBe(created!.id);

    state = projectsReducer(state, deleteProject({ projectId: created!.id }));
    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.name).toBe('Summer Cut (Copy)');
  });

  it('reorders video clips with reflow + undo and repositions text clips cleanly', () => {
    let state = projectsReducer(
      undefined,
      createProjectFromMedia({
        name: 'Reorder Test',
        mediaItems: [
          {
            uri: 'content://media/1',
            displayName: 'first.mp4',
            mediaType: 'video',
            durationMs: 3000,
            width: 1080,
            height: 1920,
          },
          {
            uri: 'content://media/2',
            displayName: 'second.mp4',
            mediaType: 'video',
            durationMs: 4000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = state.items[0]!.id;
    const firstClipId = state.items[0]!.timeline.tracks[0]!.clips[0]!.id;

    state = projectsReducer(
      state,
      reorderVideoClip({ projectId, clipId: firstClipId, direction: 'right' }),
    );
    const reorderedClips = state.items[0]!.timeline.tracks[0]!.clips;
    expect(reorderedClips[0]?.displayName).toBe('second.mp4');
    expect(reorderedClips[0]?.timelineStartMs).toBe(0);
    expect(reorderedClips[1]?.displayName).toBe('first.mp4');
    expect(reorderedClips[1]?.timelineStartMs).toBe(4000);

    // Undo restores original order and start offsets
    state = projectsReducer(state, undoTimeline({ projectId }));
    expect(state.items[0]!.timeline.tracks[0]!.clips[0]?.displayName).toBe(
      'first.mp4',
    );

    // Reposition a text overlay start time cleanly
    state = projectsReducer(
      state,
      addTextOverlay({ projectId, content: 'Intro Title', startMs: 500 }),
    );
    const textTrack = state.items[0]!.timeline.tracks.find(
      t => t.type === 'text',
    );
    const textClipId = textTrack!.clips[0]!.id;

    state = projectsReducer(
      state,
      repositionClipStart({
        projectId,
        clipId: textClipId,
        timelineStartMs: 2200,
      }),
    );
    const movedText = state.items[0]!.timeline.tracks.find(
      t => t.type === 'text',
    )?.clips[0];
    expect(movedText?.timelineStartMs).toBe(2200);
  });

  it('independently repositions and resizes video and audio clips on the shared timeline while resolving overlaps and honoring track locks', () => {
    let state = projectsReducer(
      undefined,
      createProjectFromMedia({
        name: 'Sync Cut',
        mediaItems: [
          {
            uri: 'content://media/video/1',
            displayName: 'shot_1.mp4',
            mediaType: 'video',
            durationMs: 5000,
            width: 1080,
            height: 1920,
          },
          {
            uri: 'content://media/video/2',
            displayName: 'shot_2.mp4',
            mediaType: 'video',
            durationMs: 4000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = state.items[0]!.id;
    state = projectsReducer(
      state,
      addAudioTrackClip({
        projectId,
        title: 'Lo-Fi Bed',
        startMs: 0,
        durationMs: 8000,
        sourceUri: 'file:///cache/lofi.wav',
      }),
    );

    const vid1Id = state.items[0]!.timeline.tracks[0]!.clips[0]!.id;
    const vid2Id = state.items[0]!.timeline.tracks[0]!.clips[1]!.id;
    const audId = state.items[0]!.timeline.tracks.find(t => t.type === 'audio')!
      .clips[0]!.id;

    // Move first video clip forward to 1500ms -> audio clip remains independently at 0ms, and sibling video clip shifts cleanly to avoid overlap
    state = projectsReducer(
      state,
      repositionClipStart({ projectId, clipId: vid1Id, timelineStartMs: 1500 }),
    );
    const vTrackAfterMove = state.items[0]!.timeline.tracks[0]!;
    expect(vTrackAfterMove.clips[0]?.timelineStartMs).toBe(1500);
    expect(vTrackAfterMove.clips[1]?.id).toBe(vid2Id);
    expect(vTrackAfterMove.clips[1]?.timelineStartMs).toBe(6500);
    expect(
      state.items[0]!.timeline.tracks.find(t => t.type === 'audio')?.clips[0]
        ?.timelineStartMs,
    ).toBe(0);

    // Resize audio clip from start (+1000ms) and end (-1500ms) independently of video track
    state = projectsReducer(
      state,
      trimClip({ projectId, clipId: audId, edge: 'start', deltaMs: 1000 }),
    );
    state = projectsReducer(
      state,
      trimClip({ projectId, clipId: audId, edge: 'end', deltaMs: -1500 }),
    );
    const trimmedAudio = state.items[0]!.timeline.tracks.find(
      t => t.type === 'audio',
    )?.clips[0];
    expect(trimmedAudio?.timelineStartMs).toBe(1000);
    expect(trimmedAudio?.timelineDurationMs).toBe(5500);
    expect(state.items[0]!.timeline.tracks[0]!.clips[0]?.timelineStartMs).toBe(
      1500,
    );

    // Reposition audio clip to align directly with video clip start (1500ms)
    state = projectsReducer(
      state,
      repositionClipStart({ projectId, clipId: audId, timelineStartMs: 1500 }),
    );
    expect(
      state.items[0]!.timeline.tracks.find(t => t.type === 'audio')?.clips[0]
        ?.timelineStartMs,
    ).toBe(1500);

    // Locking the audio track prevents accidental repositioning or trimming
    const audioTrackId = state.items[0]!.timeline.tracks.find(
      t => t.type === 'audio',
    )!.id;
    state = projectsReducer(
      state,
      toggleTrackLock({ projectId, trackId: audioTrackId }),
    );
    state = projectsReducer(
      state,
      repositionClipStart({ projectId, clipId: audId, timelineStartMs: 3000 }),
    );
    expect(
      state.items[0]!.timeline.tracks.find(t => t.type === 'audio')?.clips[0]
        ?.timelineStartMs,
    ).toBe(1500);
  });

  it('partitions keyframes/transitions on split, scales keyframes on speed change, supports copy/paste, enforces track lock, and interpolates keyframes accurately', () => {
    let state = projectsReducer(
      undefined,
      createProjectFromMedia({
        name: 'Pro NLE Logic',
        mediaItems: [
          {
            uri: 'content://media/video/10',
            displayName: 'master.mp4',
            mediaType: 'video',
            durationMs: 8000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = state.items[0]!.id;
    const clipId = state.items[0]!.timeline.tracks[0]!.clips[0]!.id;

    // Add linear scale keyframes at 0ms (1.0) and 6000ms (2.0)
    state = projectsReducer(
      state,
      upsertClipKeyframe({
        projectId,
        clipId,
        timeMs: 0,
        property: 'scale',
        value: 1,
        easing: 'linear',
      }),
    );
    state = projectsReducer(
      state,
      upsertClipKeyframe({
        projectId,
        clipId,
        timeMs: 6000,
        property: 'scale',
        value: 2,
        easing: 'linear',
      }),
    );

    const kfClip = state.items[0]!.timeline.tracks[0]!.clips[0]!;
    // Midpoint at 3000ms evaluates linearly to scale 1.5
    expect(evaluateClipKeyframes(kfClip, 3000).scale).toBeCloseTo(1.5, 2);

    // Split at 4000ms: first half keeps kf@0ms, second half receives kf shifted to 2000ms
    state = projectsReducer(
      state,
      splitClipAtPlayhead({ projectId, clipId, playheadMs: 4000 }),
    );
    const clipsAfterSplit = state.items[0]!.timeline.tracks[0]!.clips;
    expect(clipsAfterSplit).toHaveLength(2);
    expect(clipsAfterSplit[0]!.keyframes).toHaveLength(1);
    expect(clipsAfterSplit[0]!.keyframes[0]!.timeMs).toBe(0);
    expect(clipsAfterSplit[1]!.keyframes).toHaveLength(1);
    expect(clipsAfterSplit[1]!.keyframes[0]!.timeMs).toBe(2000);
    expect(clipsAfterSplit[1]!.transitionIn).toBeNull();

    // Apply transition on second clip, then double speed -> duration halves and keyframe scales to 1000ms
    const secondId = clipsAfterSplit[1]!.id;
    state = projectsReducer(
      state,
      setClipTransition({
        projectId,
        clipId: secondId,
        transitionType: 'fade',
        durationMs: 600,
      }),
    );
    state = projectsReducer(
      state,
      updateClipSpeed({ projectId, clipId: secondId, speed: 2 }),
    );
    const spedSecond = state.items[0]!.timeline.tracks[0]!.clips[1]!;
    expect(spedSecond.timelineDurationMs).toBe(2000);
    expect(spedSecond.keyframes[0]!.timeMs).toBe(1000);

    // Paste a copy of clip 0 at playhead 7000ms
    state = projectsReducer(
      state,
      pasteClipAtPlayhead({
        projectId,
        clip: state.items[0]!.timeline.tracks[0]!.clips[0]!,
        playheadMs: 7000,
      }),
    );
    expect(state.items[0]!.timeline.tracks[0]!.clips).toHaveLength(3);

    // Locking the video track prevents split, rotate, and delete
    const videoTrackId = state.items[0]!.timeline.tracks[0]!.id;
    state = projectsReducer(
      state,
      toggleTrackLock({ projectId, trackId: videoTrackId }),
    );
    const lockedCount = state.items[0]!.timeline.tracks[0]!.clips.length;
    state = projectsReducer(
      state,
      rotateClipBy90({ projectId, clipId: secondId }),
    );
    state = projectsReducer(
      state,
      deleteClip({ projectId, clipId: secondId }),
    );
    expect(state.items[0]!.timeline.tracks[0]!.clips).toHaveLength(lockedCount);
    expect(
      state.items[0]!.timeline.tracks[0]!.clips[1]!.transform.rotationDeg,
    ).toBe(0);
  });

  it('fits added, trimmed, and repositioned audio tracks within video timeline dimensions without expanding overall duration', () => {
    let state = projectsReducer(
      undefined,
      createProjectFromMedia({
        name: 'Audio Fit Cut',
        mediaItems: [
          {
            uri: 'content://media/video/fit1',
            displayName: 'main_10s.mp4',
            mediaType: 'video',
            durationMs: 10_000,
            width: 1080,
            height: 1920,
          },
        ],
      }),
    );

    const projectId = state.items[0]!.id;

    // 1. Adding a 60s track at 0ms auto-fits to 10s without expanding the timeline
    state = projectsReducer(
      state,
      addAudioTrackClip({
        projectId,
        title: 'Long Track 60s',
        startMs: 0,
        durationMs: 60_000,
        sourceUri: 'file:///cache/long.wav',
      }),
    );
    let project = state.items[0]!;
    let audioClip = project.timeline.tracks.find(t => t.type === 'audio')!
      .clips[0]!;
    expect(project.durationMs).toBe(10_000);
    expect(project.timeline.durationMs).toBe(10_000);
    expect(audioClip.timelineStartMs).toBe(0);
    expect(audioClip.timelineDurationMs).toBe(10_000);
    expect(audioClip.sourceEndMs).toBe(10_000);

    // 2. Trying to extend audio clip past video end stays clamped at 10s
    state = projectsReducer(
      state,
      trimClip({
        projectId,
        clipId: audioClip.id,
        edge: 'end',
        deltaMs: 5_000,
      }),
    );
    project = state.items[0]!;
    audioClip = project.timeline.tracks.find(t => t.type === 'audio')!.clips[0]!;
    expect(audioClip.timelineDurationMs).toBe(10_000);
    expect(project.durationMs).toBe(10_000);

    // 3. Adding a second audio track mid-video (7s) fits remaining 3s cleanly
    state = projectsReducer(
      state,
      addAudioTrackClip({
        projectId,
        title: 'Mid Entry SFX',
        startMs: 7_000,
        durationMs: 12_000,
        layerIndex: 1,
        sourceUri: 'file:///cache/sfx.wav',
      }),
    );
    project = state.items[0]!;
    const layer2Clip = project.timeline.tracks.filter(t => t.type === 'audio')[1]!
      .clips[0]!;
    expect(layer2Clip.timelineStartMs).toBe(7_000);
    expect(layer2Clip.timelineDurationMs).toBe(3_000);
    expect(project.durationMs).toBe(10_000);

    // 4. Trimming the video shorter (10s -> 6s) automatically refits audio tracks to stay within 6s
    const videoClipId = project.timeline.tracks[0]!.clips[0]!.id;
    state = projectsReducer(
      state,
      trimClip({
        projectId,
        clipId: videoClipId,
        edge: 'end',
        deltaMs: -4_000,
      }),
    );
    project = state.items[0]!;
    expect(project.durationMs).toBe(6_000);
    const allAudio = project.timeline.tracks
      .filter(t => t.type === 'audio')
      .flatMap(t => t.clips);
    for (const aud of allAudio) {
      expect(aud.timelineStartMs + aud.timelineDurationMs).toBeLessThanOrEqual(
        6_000,
      );
    }
  });
});

describe('formatters', () => {
  it('formats durations cleanly', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65_000)).toBe('01:05');
    expect(formatDuration(3_661_000)).toBe('1:01:01');
  });

  it('formats relative modified timestamps', () => {
    const now = 1_700_000_000_000;
    expect(formatLastModified(now - 10_000, now)).toBe('Just now');
    expect(formatLastModified(now - 5 * 60_000, now)).toBe('5m ago');
    expect(formatLastModified(now - 3 * 3_600_000, now)).toBe('3h ago');
  });
});

