import React from 'react';
import {
  ArrowUpDown,
  Bell,
  Captions,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Clock,
  Copy,
  Crop,
  Diamond,
  Download,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  Gauge,
  HardDrive,
  Home,
  Image,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Minus,
  MoreVertical,
  Music,
  Palette,
  Pause,
  Pencil,
  PictureInPicture2,
  Play,
  Plus,
  Ratio,
  Redo2,
  Rewind,
  RotateCw,
  Scissors,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideProps,
} from 'lucide-react-native';
import { colors } from '../../theme';

export type AppIconName =
  | 'plus'
  | 'film'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronUp'
  | 'chevronDown'
  | 'moreVertical'
  | 'edit'
  | 'copy'
  | 'trash'
  | 'close'
  | 'clock'
  | 'layers'
  | 'export'
  | 'bell'
  | 'user'
  | 'home'
  | 'folder'
  | 'grid'
  | 'template'
  | 'image'
  | 'captions'
  | 'wand'
  | 'compress'
  | 'sparkles'
  | 'search'
  | 'sort'
  | 'undo'
  | 'redo'
  | 'play'
  | 'pause'
  | 'fullscreen'
  | 'scissors'
  | 'audio'
  | 'text'
  | 'sticker'
  | 'sliders'
  | 'aspect'
  | 'minus'
  | 'rotate'
  | 'stepBack'
  | 'stepForward'
  | 'check'
  | 'list'
  | 'volume'
  | 'volumeMute'
  | 'gauge'
  | 'zoomIn'
  | 'zoomOut'
  | 'download'
  | 'storage'
  | 'link'
  | 'compare'
  | 'crop'
  | 'flipH'
  | 'flipV'
  | 'reverse'
  | 'eye'
  | 'eyeOff'
  | 'lock'
  | 'unlock'
  | 'keyframe'
  | 'pip'
  | 'palette'
  | 'mic'
  | 'transition'
  | 'mask';

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const ICON_MAP: Record<AppIconName, React.ComponentType<LucideProps>> = {
  plus: Plus,
  film: Film,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  chevronUp: ChevronUp,
  chevronDown: ChevronDown,
  moreVertical: MoreVertical,
  edit: Pencil,
  copy: Copy,
  trash: Trash2,
  close: X,
  clock: Clock,
  layers: Layers,
  export: Upload,
  bell: Bell,
  user: User,
  home: Home,
  folder: Folder,
  grid: LayoutGrid,
  template: LayoutGrid,
  image: Image,
  captions: Captions,
  wand: Wand2,
  compress: Minimize2,
  sparkles: Sparkles,
  search: Search,
  sort: ArrowUpDown,
  undo: Undo2,
  redo: Redo2,
  play: Play,
  pause: Pause,
  fullscreen: Maximize2,
  scissors: Scissors,
  audio: Music,
  text: Type,
  sticker: Sticker,
  sliders: SlidersHorizontal,
  aspect: Ratio,
  minus: Minus,
  rotate: RotateCw,
  stepBack: SkipBack,
  stepForward: SkipForward,
  check: Check,
  list: List,
  volume: Volume2,
  volumeMute: VolumeX,
  gauge: Gauge,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  download: Download,
  storage: HardDrive,
  link: Link2,
  compare: SplitSquareHorizontal,
  crop: Crop,
  flipH: FlipHorizontal2,
  flipV: FlipVertical2,
  reverse: Rewind,
  eye: Eye,
  eyeOff: EyeOff,
  lock: Lock,
  unlock: Unlock,
  keyframe: Diamond,
  pip: PictureInPicture2,
  palette: Palette,
  mic: Mic,
  transition: Shuffle,
  mask: CircleDot,
};

/**
 * Crisp studio vector icon set backed by lucide-react-native & react-native-svg.
 */
function AppIconBase({
  name,
  size = 20,
  color = colors.textPrimary,
  strokeWidth = 2,
}: AppIconProps) {
  const IconComponent = ICON_MAP[name];
  const isFilledPlay = name === 'play';
  return (
    <IconComponent
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      fill={isFilledPlay ? color : 'none'}
    />
  );
}

export const AppIcon = React.memo(AppIconBase);
