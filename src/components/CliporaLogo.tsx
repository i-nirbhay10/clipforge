import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, shadows } from '../theme';

interface CliporaLogoProps {
  size?: number;
  showAmbientGlow?: boolean;
}

/**
 * Clipforge Editorial Studio emblem:
 * Clean elevated white squircle with Deep Teal aperture arc,
 * crisp ink play prism, and Warm Ochre playhead dot.
 */
export function CliporaLogo({
  size = 96,
  showAmbientGlow = false,
}: CliporaLogoProps) {
  const cornerRadius = Math.round(size * 0.26);
  const ringSize = Math.round(size * 0.56);
  const ringStroke = Math.max(2.5, Math.round(size * 0.078));
  const triSize = Math.max(4, Math.round(size * 0.125));
  const dotSize = Math.max(4, Math.round(size * 0.11));

  return (
    <View
      style={[
        styles.plate,
        showAmbientGlow && shadows.elevated,
        {
          width: size,
          height: size,
          borderRadius: cornerRadius,
          borderColor: showAmbientGlow ? colors.accentBorder : colors.border,
        },
      ]}>
      <View
        style={[
          styles.apertureRing,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderWidth: ringStroke,
          },
        ]}>
        <View
          style={[
            styles.playTriangle,
            {
              borderTopWidth: triSize,
              borderBottomWidth: triSize,
              borderLeftWidth: Math.round(triSize * 1.45),
              marginLeft: Math.max(2, Math.round(size * 0.045)),
            },
          ]}
        />
      </View>
      <View
        style={[
          styles.ochreDot,
          {
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            top: Math.round(size * 0.16),
            right: Math.round(size * 0.16),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: colors.cardBackground,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  apertureRing: {
    borderColor: colors.primary,
    borderRightColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderStyle: 'solid',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.textPrimary,
  },
  ochreDot: {
    position: 'absolute',
    backgroundColor: colors.ochre,
  },
});
