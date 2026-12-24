export type AspectRatioPreset = '16:9' | '9:16' | '1:1' | '4:5';

export type ClipType = 'video' | 'image' | 'audio' | 'text' | 'sticker';

export type TrackType = 'video' | 'overlay' | 'audio' | 'text';

export type ProjectStatus = 'draft' | 'active' | 'exported';

export type CropPreset = 'original' | '9:16' | '16:9' | '1:1' | '4:5';

export type MaskShape =
  | 'none'
  | 'circle'
  | 'rounded'
  | 'rectangle'
  | 'split'
  | 'filmstrip';

export type StickerCategory = 'emoji' | 'animated' | 'gif' | 'custom';
export type StickerMotion = 'none' | 'bounce' | 'pulse' | 'spin' | 'float';

export type SpeedRampPresetId =
  | 'none'
  | 'montage'
  | 'hero'
  | 'bullet'
  | 'jumpCut'
  | 'flashIn'
  | 'flashOut';

export interface SpeedRampPoint {
  t: number; // 0..1 normalized position along clip
  speed: number; // 0.25..4.0 playback speed multiplier
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface ClipTransform {
  position: Vec2;
  scale: number;
  scaleX?: number;
  scaleY?: number;
  rotationDeg: number;
  flipH?: boolean;
  flipV?: boolean;
  cropPreset?: CropPreset;
}

export interface ColorGradingSettings {
  exposure: number; // -1 to 1
  contrast: number; // -1 to 1
  saturation: number; // -1 to 1
  warmth: number; // -1 to 1
}

export interface ClipAnimation {
  entrance?: string;
  exit?: string;
  loop?: string;
  durationMs?: number;
}

export interface ClipMask {
  shape: MaskShape;
  size: number; // 0.3 to 1.0
  feather: number; // 0 to 1
}

export interface ClipChromaKey {
  enabled: boolean;
  keyColor: string;
  sensitivity: number; // 0 to 1
  spillSuppression: number; // 0 to 1
}

export interface CanvasBackground {
  mode: 'solid' | 'gradient' | 'blur';
  color: string;
  gradientColors: [string, string];
  blurAmount: number; // 0 to 1
}

export interface ClipEffect {
  id: string;
  type: string;
  intensity: number;
  params: Record<string, number | string | boolean>;
}

export interface ClipTransition {
  id: string;
  type: string;
  durationMs: number;
}

export interface TextOverlayStyle {
  content: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  isBold?: boolean;
  isItalic?: boolean;
  backgroundColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowRadius?: number;
  alignment: 'left' | 'center' | 'right';
  letterSpacing?: number; // canonical design units (-2..12, default 0)
  lineHeightMultiplier?: number; // multiplier of fontSize (0.85..2.2, default 1.24)
  boxWidthNorm?: number; // max text wrap width as ratio of canvas width (0.2..0.95, default 0.88)
  animation?: string;
}

export type KeyframeProperty =
  | 'positionX'
  | 'positionY'
  | 'scale'
  | 'rotationDeg'
  | 'opacity'
  | 'volume';

export interface Keyframe {
  id: string;
  timeMs: number;
  property: KeyframeProperty;
  value: number;
  easing: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
}

export interface TimelineClip {
  id: string;
  trackId: string;
  type: ClipType;
  mediaSourceUri: string | null;
  displayName: string;
  thumbnailUri: string | null;
  timelineStartMs: number;
  timelineDurationMs: number;
  sourceStartMs: number;
  sourceEndMs: number;
  playbackSpeed: number;
  speedRamp?: SpeedRampPresetId;
  beatMarkersMs?: number[];
  isReversed?: boolean;
  volume: number;
  isMuted: boolean;
  fadeInMs: number;
  fadeOutMs: number;
  opacity: number;
  transform: ClipTransform;
  colorGrading?: ColorGradingSettings;
  animation?: ClipAnimation;
  mask?: ClipMask;
  chromaKey?: ClipChromaKey;
  stickerCategory?: StickerCategory;
  stickerMotion?: StickerMotion;
  effects: ClipEffect[];
  transitionIn: ClipTransition | null;
  transitionOut: ClipTransition | null;
  textStyle: TextOverlayStyle | null;
  keyframes: Keyframe[];
}

export interface TimelineTrack {
  id: string;
  type: TrackType;
  name: string;
  order: number;
  isMuted: boolean;
  isLocked: boolean;
  isHidden?: boolean;
  clips: TimelineClip[];
}

export interface ProjectTimeline {
  tracks: TimelineTrack[];
  durationMs: number;
}

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  canvasWidth: number;
  canvasHeight: number;
  frameRate: 30 | 60;
  aspectRatio: AspectRatioPreset;
  canvasBackground?: CanvasBackground;
  thumbnailUri: string | null;
  durationMs: number;
  createdAt: number;
  updatedAt: number;
  timeline: ProjectTimeline;
}

export interface ProjectHistoryState {
  past: ProjectTimeline[];
  future: ProjectTimeline[];
}
