import React from 'react';
import {
  AppIconName,
  ModalSizePreset,
  StudioModal,
} from '../../../components';
import { AudioCatalogTrack, AudioSourceMode } from '../../audio';
import {
  AspectRatioPreset,
  CanvasBackground,
  ClipAnimation,
  ClipChromaKey,
  Keyframe,
  ClipMask,
  ColorGradingSettings,
  CropPreset,
  KeyframeProperty,
  SpeedRampPresetId,
  TimelineClip,
  TimelineTrack,
  Vec2,
} from '../../../types';
import { EditorToolId } from './EditorBottomToolbar';
import {
  AddStickerPayload,
  AdvancedEditingPanel,
  AnimationsPanel,
  AudioMixPanel,
  CanvasPanel,
  EditToolsPanel,
  EffectsFiltersPanel,
  StickersPanel,
  TextCaptionsPanel,
  TransitionsPanel,
} from './panels';

interface EditorToolPanelProps {
  activeTool: EditorToolId | null;
  initialEditSubTab?: 'cut' | 'transform' | 'speed';
  selectedClip: TimelineClip | null;
  originalVideoClip: TimelineClip | null;
  videoClips: TimelineClip[];
  addedAudioClips: TimelineClip[];
  tracks: TimelineTrack[];
  playheadMs: number;
  aspectRatio: AspectRatioPreset;
  frameRate: 30 | 60;
  canvasBackground: CanvasBackground;
  onClose: () => void;
  // Edit
  onOpenPrecisionTrim: () => void;
  onSplit: () => void;
  onFreezeFrame?: () => void;
  onTrimEnd: (deltaMs: number) => void;
  onChangeSpeed: (speed: number) => void;
  onSelectSpeedRamp?: (presetId: SpeedRampPresetId) => void;
  onRotate: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onChangeScale: (scale: number) => void;
  onSelectCrop: (crop: CropPreset) => void;
  onToggleReverse: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  // Audio
  onExtractOriginalAudio: () => void;
  onSelectAudioClip: (clipId: string) => void;
  onToggleAudioClipMute: (clipId: string) => void;
  onChangeAudioClipVolume: (clipId: string, volume: number) => void;
  onChangeAudioClipFade: (
    clipId: string,
    fadeInMs: number,
    fadeOutMs: number,
  ) => void;
  onDeleteAudioClip: (clipId: string) => void;
  onSyncAllTrackVolumes: (volume: number) => void;
  onToggleBeatMarkers?: (clip: TimelineClip) => void;
  onAddAudioTrack: () => void;
  onQuickAddCatalogTrack?: (track: AudioCatalogTrack) => void;
  onOpenAudioStudio: (initialMode?: AudioSourceMode) => void;
  // Text & Captions
  onAddText: (
    content: string,
    color: string,
    isCaption: boolean,
    fontFamily?: string,
    animation?: string,
    fontSize?: number,
  ) => void;
  onGenerateAutoCaptions: () => void;
  onOpenTextStudio: (mode: 'text' | 'captions') => void;
  // Stickers & Custom Overlays
  onAddSticker: (payload: AddStickerPayload) => void;
  onImportCustomOverlay: () => void;
  // Effects & Color Grading
  onSelectEffect: (presetId: string) => void;
  onSelectFilter: (presetId: string) => void;
  onChangeColorGrading: (patch: Partial<ColorGradingSettings>) => void;
  onOpenFiltersStudio: (mode: 'filters' | 'effects') => void;
  // Canvas
  onSelectAspectRatio: (preset: AspectRatioPreset) => void;
  onSelectFrameRate: (fps: 30 | 60) => void;
  onChangeCanvasBackground: (bg: CanvasBackground) => void;
  // Transitions
  onApplyTransition: (
    targetClipId: string,
    transitionType: string,
    durationMs: number,
  ) => void;
  onOpenTransitionsStudio: (targetClipId?: string) => void;
  // Animations & Keyframes
  onUpdateAnimation: (patch: Partial<ClipAnimation>) => void;
  onAddKeyframe: (
    property: KeyframeProperty,
    value: number,
    easing?: Keyframe['easing'],
  ) => void;
  onRemoveKeyframe: (keyframeId: string) => void;
  // Advanced (Mask, Chroma Key, PiP, Layers, Opacity)
  onUpdateMask: (mask: ClipMask) => void;
  onUpdateChromaKey: (chromaKey: ClipChromaKey) => void;
  onUpdateOpacity: (opacity: number) => void;
  onAddPipOverlay: () => void;
  onSetPipPosition: (pos: Vec2) => void;
  onSetPipScale: (scale: number) => void;
  onSelectLayerClip: (clipId: string) => void;
  onToggleTrackVisibility: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
}

const TOOL_META: Record<
  EditorToolId,
  {
    title: string;
    icon: AppIconName;
    subtitle: string;
    size: ModalSizePreset;
  }
> = {
  edit: {
    title: 'Edit Clip',
    icon: 'scissors',
    subtitle: 'Cut, frame, freeze, or shape playback pace on the active clip.',
    size: 'standard',
  },
  audio: {
    title: 'Audio & Mix',
    icon: 'audio',
    subtitle: 'Add music, SFX, or voiceovers and balance layered levels.',
    size: 'rich',
  },
  text: {
    title: 'Text Overlay',
    icon: 'text',
    subtitle: 'Drop styled titles onto the timeline and position them on canvas.',
    size: 'standard',
  },
  stickers: {
    title: 'Stickers & Overlays',
    icon: 'sticker',
    subtitle: 'Layer emojis, animated badges, or custom picture-in-picture media.',
    size: 'standard',
  },
  effects: {
    title: 'Visual Effects',
    icon: 'sparkles',
    subtitle: 'Apply atmospheric looks like glow, VHS scanlines, or letterbox.',
    size: 'standard',
  },
  filters: {
    title: 'Color & Filters',
    icon: 'sliders',
    subtitle: 'Pick a curated color grade or fine-tune exposure and warmth.',
    size: 'standard',
  },
  captions: {
    title: 'Captions & Subtitles',
    icon: 'captions',
    subtitle: 'Generate timed subtitle cues or add individual caption lines.',
    size: 'standard',
  },
  canvas: {
    title: 'Canvas & Backdrop',
    icon: 'aspect',
    subtitle: 'Choose output aspect ratio, frame rate, and background fill.',
    size: 'compact',
  },
  transitions: {
    title: 'Transitions',
    icon: 'transition',
    subtitle: 'Smoothly blend the cut between two adjacent video clips.',
    size: 'standard',
  },
  animations: {
    title: 'Motion & Keyframes',
    icon: 'keyframe',
    subtitle: 'Add entrance/exit motion or animate properties over time.',
    size: 'standard',
  },
  advanced: {
    title: 'Advanced Studio',
    icon: 'layers',
    subtitle: 'Shape masks, chroma key removal, opacity, and track locking.',
    size: 'rich',
  },
};

function EditorToolPanelBase(props: EditorToolPanelProps) {
  const { activeTool, onClose } = props;

  if (!activeTool) {
    return null;
  }

  const meta = TOOL_META[activeTool];
  const modalBadge =
    activeTool === 'audio'
      ? `${props.addedAudioClips.length} ${
          props.addedAudioClips.length === 1 ? 'track' : 'tracks'
        }`
      : activeTool === 'canvas'
        ? `${props.aspectRatio} · ${props.frameRate}fps`
        : activeTool === 'edit' && props.selectedClip
          ? `${props.selectedClip.playbackSpeed.toFixed(1)}x`
          : activeTool === 'transitions'
            ? `${Math.max(0, props.videoClips.length - 1)} ${
                props.videoClips.length - 1 === 1 ? 'cut' : 'cuts'
              }`
            : undefined;

  return (
    <StudioModal
      visible
      testID={`editor-panel-${activeTool}`}
      closeButtonTestID="editor-panel-close"
      title={meta.title}
      subtitle={meta.subtitle}
      badge={modalBadge}
      icon={meta.icon}
      size={meta.size}
      onDismiss={onClose}>
      {activeTool === 'edit' ? (
        <EditToolsPanel
          selectedClip={props.selectedClip}
          initialSubTab={props.initialEditSubTab}
          onOpenPrecisionTrim={props.onOpenPrecisionTrim}
          onSplit={props.onSplit}
          onFreezeFrame={props.onFreezeFrame}
          onTrimEnd={props.onTrimEnd}
          onChangeSpeed={props.onChangeSpeed}
          onSelectSpeedRamp={props.onSelectSpeedRamp}
          onRotate={props.onRotate}
          onFlipHorizontal={props.onFlipHorizontal}
          onFlipVertical={props.onFlipVertical}
          onChangeScale={props.onChangeScale}
          onSelectCrop={props.onSelectCrop}
          onToggleReverse={props.onToggleReverse}
          onDuplicate={props.onDuplicate}
          onDelete={props.onDelete}
        />
      ) : null}

      {activeTool === 'audio' ? (
        <AudioMixPanel
          selectedClip={props.selectedClip}
          hasOriginalVideo={Boolean(props.originalVideoClip)}
          addedAudioClips={props.addedAudioClips}
          onExtractOriginalAudio={props.onExtractOriginalAudio}
          onSelectAudioClip={props.onSelectAudioClip}
          onToggleAudioClipMute={props.onToggleAudioClipMute}
          onChangeAudioClipVolume={props.onChangeAudioClipVolume}
          onChangeAudioClipFade={props.onChangeAudioClipFade}
          onDeleteAudioClip={props.onDeleteAudioClip}
          onSyncAllTrackVolumes={props.onSyncAllTrackVolumes}
          onToggleBeatMarkers={props.onToggleBeatMarkers}
          onAddAudioTrack={props.onAddAudioTrack}
          onQuickAddCatalogTrack={props.onQuickAddCatalogTrack}
          onOpenAudioStudio={props.onOpenAudioStudio}
        />
      ) : null}

      {activeTool === 'filters' || activeTool === 'effects' ? (
        <EffectsFiltersPanel
          mode={activeTool}
          selectedClip={props.selectedClip}
          onSelectFilter={props.onSelectFilter}
          onSelectEffect={props.onSelectEffect}
          onChangeColorGrading={props.onChangeColorGrading}
          onOpenFiltersStudio={props.onOpenFiltersStudio}
        />
      ) : null}

      {activeTool === 'text' || activeTool === 'captions' ? (
        <TextCaptionsPanel
          mode={activeTool}
          onAddText={props.onAddText}
          onGenerateAutoCaptions={props.onGenerateAutoCaptions}
          onOpenTextStudio={props.onOpenTextStudio}
        />
      ) : null}

      {activeTool === 'stickers' ? (
        <StickersPanel
          onAddSticker={props.onAddSticker}
          onImportCustomOverlay={props.onImportCustomOverlay}
        />
      ) : null}

      {activeTool === 'canvas' ? (
        <CanvasPanel
          aspectRatio={props.aspectRatio}
          frameRate={props.frameRate}
          canvasBackground={props.canvasBackground}
          onSelectAspectRatio={props.onSelectAspectRatio}
          onSelectFrameRate={props.onSelectFrameRate}
          onChangeCanvasBackground={props.onChangeCanvasBackground}
        />
      ) : null}

      {activeTool === 'transitions' ? (
        <TransitionsPanel
          videoClips={props.videoClips}
          selectedClip={props.selectedClip}
          onApplyTransition={props.onApplyTransition}
          onOpenTransitionsStudio={props.onOpenTransitionsStudio}
        />
      ) : null}

      {activeTool === 'animations' ? (
        <AnimationsPanel
          selectedClip={props.selectedClip}
          playheadMs={props.playheadMs}
          onUpdateAnimation={props.onUpdateAnimation}
          onAddKeyframe={props.onAddKeyframe}
          onRemoveKeyframe={props.onRemoveKeyframe}
        />
      ) : null}

      {activeTool === 'advanced' ? (
        <AdvancedEditingPanel
          selectedClip={props.selectedClip}
          tracks={props.tracks}
          onUpdateMask={props.onUpdateMask}
          onUpdateChromaKey={props.onUpdateChromaKey}
          onUpdateOpacity={props.onUpdateOpacity}
          onAddPipOverlay={props.onAddPipOverlay}
          onSetPipPosition={props.onSetPipPosition}
          onSetPipScale={props.onSetPipScale}
          onSelectClip={props.onSelectLayerClip}
          onToggleTrackVisibility={props.onToggleTrackVisibility}
          onToggleTrackLock={props.onToggleTrackLock}
        />
      ) : null}
    </StudioModal>
  );
}

export const EditorToolPanel = React.memo(EditorToolPanelBase);
