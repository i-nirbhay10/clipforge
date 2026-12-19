import React from 'react';
import {
  Platform,
  requireNativeComponent,
  StyleProp,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';

export interface NativeVideoSurfaceProps {
  active?: boolean;
  sourceUri: string | null;
  paused: boolean;
  seekPositionMs: number;
  volume: number;
  playbackSpeed: number;
  style?: StyleProp<ViewStyle>;
}

const VIEW_NAME = 'CliporaPreviewView';

const hasNativePreview =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig?.(VIEW_NAME) != null;

const NativeCliporaPreviewView = hasNativePreview
  ? requireNativeComponent<NativeVideoSurfaceProps>(VIEW_NAME)
  : null;

function NativeVideoSurfaceBase(props: NativeVideoSurfaceProps) {
  if (!NativeCliporaPreviewView || !props.sourceUri || props.active === false) {
    return <View style={props.style} />;
  }
  return <NativeCliporaPreviewView {...props} />;
}

export const NativeVideoSurface = React.memo(NativeVideoSurfaceBase);
