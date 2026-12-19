import React from 'react';
import {
  AppIconName,
  ModalSizePreset,
  StudioModal,
} from '../../../components';
import { AudioSourceMode } from '../../audio';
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
  onTrimEnd: (deltaMs: number) => void;
  onChangeSpeed: (speed: number) => void;
  onRotate: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onChangeScale: (scale: number) => void;
  onSelectCrop: (crop: CropPreset) => void;
  onToggleReverse: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  // Audio
  onToggleOriginalMute: () => void;
  onChangeOriginalVolume: (volume: number) => void;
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
  onAddAudioTrack: () => void;
  onOpenAudioStudio: (initialMode?: AudioSourceMode) => void;
  // Text & Captions
  onAddText: (
    content: string,
    color: string,
    isCaption: boolean,
    fontFamily?: string,
    animation?: string,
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
    tip: string;
    size: ModalSizePreset;
  }
> = {
  edit: {
    title: 'Edit Clip',
    icon: 'scissors',
    tip: 'Trim, split, crop, rotate, flip, resize, reverse, and adjust speed.',
    size: 'standard',
  },
  audio: {
    title: 'Audio & Mix',
    icon: 'audio',
    tip: 'Music library, SFX, voiceover, extraction, volume, and fade controls.',
    size: 'rich',
  },
  text: {
    title: 'Text Overlay',
    icon: 'text',
    tip: 'Add styled text overlays with custom fonts, colors, and animations.',
    size: 'standard',
  },
  stickers: {
    title: 'Stickers & GIFs',
    icon: 'sticker',
    tip: 'Drop emojis, animated badges, GIFs, or custom image overlays.',
    size: 'standard',
  },
  effects: {
    title: 'Visual Effects',
    icon: 'sparkles',
    tip: 'Apply blur, glow, glitch, light leaks, VHS, and cinematic effects.',
    size: 'standard',
  },
  filters: {
    title: 'Color & Filters',
    icon: 'sliders',
    tip: 'Apply cinematic filters or fine-tune exposure, contrast, and warmth.',
    size: 'standard',
  },
  captions: {
    title: 'Captions & Subtitles',
    icon: 'captions',
    tip: 'Generate timed auto-captions or place custom subtitle cues.',
    size: 'standard',
  },
  canvas: {
    title: 'Canvas & Backdrop',
    icon: 'aspect',
    tip: 'Switch aspect ratios, frame rate, solid colors, gradients, or blur.',
    size: 'compact',
  },
  transitions: {
    title: 'Transitions',
    icon: 'transition',
    tip: 'Blend scene cuts with Fade, Slide, Zoom, Whip Blur, or 3D Flip.',
    size: 'standard',
  },
  animations: {
    title: 'Animations & Keyframes',
    icon: 'keyframe',
    tip: 'Add entrance, exit, loop motion, and keyframe animation curves.',
    size: 'standard',
  },
  advanced: {
    title: 'Advanced Studio',
    icon: 'layers',
    tip: 'Masking, chroma key, picture-in-picture, layer visibility, and opacity.',
    size: 'rich',
  },
};

function EditorToolPanelBase(props: EditorToolPanelProps) {
  const { activeTool, onClose } = props;

  if (!activeTool) {
    return null;
  }

  const meta = TOOL_META[activeTool];

  return (
    <StudioModal
      visible
      testID={`editor-panel-${activeTool}`}
      closeButtonTestID="editor-panel-close"
      title={meta.title}
      icon={meta.icon}
      size={meta.size}
      onDismiss={onClose}>
      {activeTool === 'edit' ? (
        <EditToolsPanel
          selectedClip={props.selectedClip}
          initialSubTab={props.initialEditSubTab}
          onOpenPrecisionTrim={props.onOpenPrecisionTrim}
          onSplit={props.onSplit}
          onTrimEnd={props.onTrimEnd}
          onChangeSpeed={props.onChangeSpeed}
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
          originalVideoClip={props.originalVideoClip}
          addedAudioClips={props.addedAudioClips}
          onToggleOriginalMute={props.onToggleOriginalMute}
          onChangeOriginalVolume={props.onChangeOriginalVolume}
          onExtractOriginalAudio={props.onExtractOriginalAudio}
          onSelectAudioClip={props.onSelectAudioClip}
          onToggleAudioClipMute={props.onToggleAudioClipMute}
          onChangeAudioClipVolume={props.onChangeAudioClipVolume}
          onChangeAudioClipFade={props.onChangeAudioClipFade}
          onDeleteAudioClip={props.onDeleteAudioClip}
          onSyncAllTrackVolumes={props.onSyncAllTrackVolumes}
          onAddAudioTrack={props.onAddAudioTrack}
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
