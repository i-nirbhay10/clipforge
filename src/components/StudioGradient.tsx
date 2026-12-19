import React from 'react';
import { StyleSheet } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { StudioGradientPreset, useAppTheme } from '../theme';

export type GradientDirection = 'horizontal' | 'vertical' | 'diagonal';

interface StudioGradientProps {
  preset?: StudioGradientPreset;
  colors?: readonly string[];
  direction?: GradientDirection;
}

const DIRECTION_POINTS: Record<
  GradientDirection,
  { start: { x: number; y: number }; end: { x: number; y: number } }
> = {
  horizontal: { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } },
  vertical: { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } },
  diagonal: { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
};

/**
 * Native GPU-accelerated linear gradient fill powered by react-native-linear-gradient.
 * Renders directly via Android's android.graphics.LinearGradient shader with true alpha
 * blending and crisp borderRadius clipping.
 */
function StudioGradientBase({
  preset = 'accent',
  colors: customColors,
  direction = 'diagonal',
}: StudioGradientProps) {
  const { gradients } = useAppTheme();
  const palette = customColors ?? gradients[preset];
  const { start, end } = DIRECTION_POINTS[direction];

  return (
    <LinearGradient
      colors={palette as string[]}
      start={start}
      end={end}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    />
  );
}

export const StudioGradient = React.memo(StudioGradientBase);
