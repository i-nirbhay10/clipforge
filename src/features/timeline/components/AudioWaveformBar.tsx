import React, { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../theme';

interface AudioWaveformBarProps {
  seedKey: string;
  width?: number;
  height: number;
  muted?: boolean;
  peaks?: number[] | null;
  /** When true, fills parent flex width and measures exact available width via onLayout. */
  responsive?: boolean;
}

/**
 * Hardware-composited SVG vector audio waveform renderer: collapses up to 84 bars
 * into 2 SVG <Path> draw calls instead of dozens of native Android <View> nodes.
 */
function AudioWaveformBarBase({
  seedKey,
  width = 140,
  height,
  muted = false,
  peaks = null,
  responsive = false,
}: AudioWaveformBarProps) {
  const [measuredWidth, setMeasuredWidth] = useState(width);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextW = Math.round(event.nativeEvent.layout.width);
    if (nextW >= 20) {
      setMeasuredWidth(prev => (Math.abs(prev - nextW) < 4 ? prev : nextW));
    }
  }, []);

  const safeWidth = Math.max(20, Math.round(responsive ? measuredWidth : width));
  const safeHeight = Math.max(12, Math.round(height));

  const { basePath, peakPath } = useMemo(() => {
    const step = 4.5;
    const count = Math.min(84, Math.max(6, Math.floor(safeWidth / step)));
    const midY = safeHeight / 2;
    const baseSegments: string[] = [];
    const peakSegments: string[] = [];

    if (peaks && peaks.length > 0) {
      for (let i = 0; i < count; i += 1) {
        const sampleIdx = Math.min(
          peaks.length - 1,
          Math.floor((i / count) * peaks.length),
        );
        const amp = Math.max(0.08, Math.min(1, peaks[sampleIdx] ?? 0.25));
        const ratio = muted ? 0.16 : 0.18 + amp * 0.82;
        const halfBar = Math.max(1.5, (safeHeight * 0.8 * ratio) / 2);
        const x = (i * step + 1.5).toFixed(1);
        const y1 = (midY - halfBar).toFixed(1);
        const y2 = (midY + halfBar).toFixed(1);
        const cmd = `M${x} ${y1}V${y2}`;
        if (!muted && amp > 0.62) {
          peakSegments.push(cmd);
        } else {
          baseSegments.push(cmd);
        }
      }
      return {
        basePath: baseSegments.join(' '),
        peakPath: peakSegments.join(' '),
      };
    }

    let seed = 7;
    for (let i = 0; i < seedKey.length; i += 1) {
      seed = (seed * 31 + seedKey.charCodeAt(i)) % 997;
    }

    for (let i = 0; i < count; i += 1) {
      const wave = Math.abs(
        Math.sin((i + seed) * 0.65) * 0.55 +
          Math.cos((i * 1.3 + seed) * 0.35) * 0.45,
      );
      const ratio = muted ? 0.16 : 0.22 + wave * 0.72;
      const halfBar = Math.max(1.5, (safeHeight * 0.78 * ratio) / 2);
      const x = (i * step + 1.5).toFixed(1);
      const y1 = (midY - halfBar).toFixed(1);
      const y2 = (midY + halfBar).toFixed(1);
      const cmd = `M${x} ${y1}V${y2}`;
      if (!muted && i % 3 === 0) {
        peakSegments.push(cmd);
      } else {
        baseSegments.push(cmd);
      }
    }

    return {
      basePath: baseSegments.join(' '),
      peakPath: peakSegments.join(' '),
    };
  }, [muted, peaks, safeHeight, safeWidth, seedKey]);

  return (
    <View
      pointerEvents="none"
      onLayout={responsive ? handleLayout : undefined}
      style={[
        styles.wrap,
        responsive ? styles.wrapResponsive : { width: safeWidth },
        { height: safeHeight },
      ]}>
      <Svg width={safeWidth} height={safeHeight}>
        {basePath ? (
          <Path
            d={basePath}
            stroke={muted ? colors.textMuted : colors.ochre}
            strokeOpacity={muted ? 0.35 : 0.48}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        ) : null}
        {peakPath ? (
          <Path
            d={peakPath}
            stroke={colors.ochre}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    </View>
  );
}

export const AudioWaveformBar = React.memo(AudioWaveformBarBase);

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  wrapResponsive: {
    flex: 1,
    minWidth: 0,
  },
});
