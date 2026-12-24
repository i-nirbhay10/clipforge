import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii } from '../../../theme';
import {
  CanvasSnapGuides,
  SAFE_ZONE_INSET_RATIO,
} from '../utils/canvasSnap';

interface CanvasSnapGuideOverlayProps {
  guides: CanvasSnapGuides;
  frameW: number;
  frameH: number;
  visible?: boolean;
}

/**
 * Shared visual alignment guide overlay rendered above the video canvas during
 * drag and resize interactions: 10% safe-zone boundary, center crosshairs,
 * safe-edge lines, canvas perimeter snap highlights, and object-to-object guides.
 */
function CanvasSnapGuideOverlayBase({
  guides,
  frameW,
  frameH,
  visible = true,
}: CanvasSnapGuideOverlayProps) {
  if (!visible) {
    return null;
  }

  const insetX = Math.round(frameW * SAFE_ZONE_INSET_RATIO);
  const insetY = Math.round(frameH * SAFE_ZONE_INSET_RATIO);

  return (
    <>
      {guides.isDragging || guides.isResizing ? (
        <View
          testID="canvas-safe-zone-frame"
          pointerEvents="none"
          style={[
            styles.safeZoneFrame,
            {
              left: insetX,
              right: insetX,
              top: insetY,
              bottom: insetY,
            },
          ]}
        />
      ) : null}

      {guides.centerX ? (
        <View
          testID="canvas-snap-guide-vertical"
          pointerEvents="none"
          style={styles.snapGuideVertical}
        />
      ) : null}

      {guides.centerY ? (
        <View
          testID="canvas-snap-guide-horizontal"
          pointerEvents="none"
          style={styles.snapGuideHorizontal}
        />
      ) : null}

      {guides.safeLeft ? (
        <View
          testID="canvas-snap-guide-safe-left"
          pointerEvents="none"
          style={[styles.safeGuideVertical, { left: insetX }]}
        />
      ) : null}

      {guides.safeRight ? (
        <View
          testID="canvas-snap-guide-safe-right"
          pointerEvents="none"
          style={[styles.safeGuideVertical, { right: insetX }]}
        />
      ) : null}

      {guides.safeTop ? (
        <View
          testID="canvas-snap-guide-safe-top"
          pointerEvents="none"
          style={[styles.safeGuideHorizontal, { top: insetY }]}
        />
      ) : null}

      {guides.safeBottom ? (
        <View
          testID="canvas-snap-guide-safe-bottom"
          pointerEvents="none"
          style={[styles.safeGuideHorizontal, { bottom: insetY }]}
        />
      ) : null}

      {guides.edgeLeft ? (
        <View
          testID="canvas-snap-guide-edge-left"
          pointerEvents="none"
          style={[styles.edgeGuideVertical, styles.edgeLeftPos]}
        />
      ) : null}

      {guides.edgeRight ? (
        <View
          testID="canvas-snap-guide-edge-right"
          pointerEvents="none"
          style={[styles.edgeGuideVertical, styles.edgeRightPos]}
        />
      ) : null}

      {guides.edgeTop ? (
        <View
          testID="canvas-snap-guide-edge-top"
          pointerEvents="none"
          style={[styles.edgeGuideHorizontal, styles.edgeTopPos]}
        />
      ) : null}

      {guides.edgeBottom ? (
        <View
          testID="canvas-snap-guide-edge-bottom"
          pointerEvents="none"
          style={[styles.edgeGuideHorizontal, styles.edgeBottomPos]}
        />
      ) : null}

      {guides.objectGuideX !== null && guides.objectGuideX !== undefined ? (
        <View
          testID="canvas-snap-guide-object-x"
          pointerEvents="none"
          style={[
            styles.objectGuideVertical,
            { left: Math.round(frameW / 2 + guides.objectGuideX) },
          ]}
        />
      ) : null}

      {guides.objectGuideY !== null && guides.objectGuideY !== undefined ? (
        <View
          testID="canvas-snap-guide-object-y"
          pointerEvents="none"
          style={[
            styles.objectGuideHorizontal,
            { top: Math.round(frameH / 2 + guides.objectGuideY) },
          ]}
        />
      ) : null}
    </>
  );
}

export const CanvasSnapGuideOverlay = React.memo(CanvasSnapGuideOverlayBase);

const styles = StyleSheet.create({
  safeZoneFrame: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(128, 213, 203, 0.55)',
    borderRadius: radii.xs,
    zIndex: 18,
  },
  snapGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: colors.ochre,
    opacity: 0.92,
    zIndex: 20,
  },
  snapGuideHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: colors.ochre,
    opacity: 0.92,
    zIndex: 20,
  },
  safeGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: colors.primaryContainer,
    opacity: 0.95,
    zIndex: 20,
  },
  safeGuideHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: colors.primaryContainer,
    opacity: 0.95,
    zIndex: 20,
  },
  edgeGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2.5,
    backgroundColor: '#80D5CB',
    opacity: 0.95,
    zIndex: 21,
  },
  edgeLeftPos: {
    left: 0,
  },
  edgeRightPos: {
    right: 0,
  },
  edgeGuideHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: '#80D5CB',
    opacity: 0.95,
    zIndex: 21,
  },
  edgeTopPos: {
    top: 0,
  },
  edgeBottomPos: {
    bottom: 0,
  },
  objectGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: '#F472B6',
    opacity: 0.95,
    zIndex: 22,
  },
  objectGuideHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: '#F472B6',
    opacity: 0.95,
    zIndex: 22,
  },
});
