import { create } from 'zustand';
import { TimelineClip, TrackType } from '../types';

export interface TimelineSelectionRange {
  startMs: number;
  endMs: number;
}

export interface EditorUiState {
  playheadMs: number;
  isPlaying: boolean;
  timelineZoom: number;
  selectedClipId: string | null;
  selectedTrackType: TrackType | null;
  selectionRangeMs: TimelineSelectionRange | null;
  selectedTransitionClipId: string | null;
  copiedClip: TimelineClip | null;
  setPlayheadMs: (timeMs: number) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setTimelineZoom: (zoom: number) => void;
  setSelectedClipId: (clipId: string | null) => void;
  setSelectionState: (params: {
    clipId: string | null;
    trackType: TrackType | null;
    rangeMs: TimelineSelectionRange | null;
  }) => void;
  setSelectionRangeMs: (rangeMs: TimelineSelectionRange | null) => void;
  setSelectedTransitionClipId: (clipId: string | null) => void;
  setCopiedClip: (clip: TimelineClip | null) => void;
  resetTransientState: () => void;
}

export const useEditorUiStore = create<EditorUiState>(set => ({
  playheadMs: 0,
  isPlaying: false,
  timelineZoom: 1,
  selectedClipId: null,
  selectedTrackType: null,
  selectionRangeMs: null,
  selectedTransitionClipId: null,
  copiedClip: null,
  setPlayheadMs: playheadMs => set({ playheadMs: Math.max(0, playheadMs) }),
  setIsPlaying: isPlaying => set({ isPlaying }),
  setTimelineZoom: timelineZoom =>
    set({ timelineZoom: Math.min(4, Math.max(0.25, timelineZoom)) }),
  setSelectedClipId: selectedClipId =>
    set({ selectedClipId, selectedTransitionClipId: null }),
  setSelectionState: ({ clipId, trackType, rangeMs }) =>
    set({
      selectedClipId: clipId,
      selectedTrackType: trackType,
      selectionRangeMs: rangeMs,
      selectedTransitionClipId: null,
    }),
  setSelectionRangeMs: selectionRangeMs => set({ selectionRangeMs }),
  setSelectedTransitionClipId: selectedTransitionClipId =>
    set({ selectedTransitionClipId }),
  setCopiedClip: copiedClip =>
    set({
      copiedClip: copiedClip
        ? (JSON.parse(JSON.stringify(copiedClip)) as TimelineClip)
        : null,
    }),
  resetTransientState: () =>
    set({
      playheadMs: 0,
      isPlaying: false,
      timelineZoom: 1,
      selectedClipId: null,
      selectedTrackType: null,
      selectionRangeMs: null,
      selectedTransitionClipId: null,
      copiedClip: null,
    }),
}));
