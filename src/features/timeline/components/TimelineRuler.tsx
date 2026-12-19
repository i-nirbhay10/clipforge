import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { colors, typography } from '../../../theme';
import { formatDuration } from '../../../utils';

export const TIMELINE_RULER_HEIGHT = 22;

interface TimelineRulerProps {
  totalDurationMs: number;
  pixelsPerSecond: number;
  leadingInset: number;
  trailingInset: number;
  height?: number;
}

/**
 * Hardware-composited SVG editorial studio timecode ruler:
 * - Batches all major & minor tick marks into 2 vector <Path> draw calls
 * - Highlights the active project span (0 -> totalDurationMs) with a crisp end-cap marker
 * - Shares TIMELINE_RULER_HEIGHT with the left track rail for pixel-exact alignment
 */
function TimelineRulerBase({
  totalDurationMs,
  pixelsPerSecond,
  leadingInset,
  trailingInset,
  height = TIMELINE_RULER_HEIGHT,
}: TimelineRulerProps) {
  const displaySeconds = Math.max(10, Math.ceil(totalDurationMs / 1000) + 4);
  const contentWidth = displaySeconds * pixelsPerSecond;
  const totalWidth = leadingInset + contentWidth + trailingInset;
  const activeSpanWidth = Math.max(
    0,
    (Math.max(0, totalDurationMs) / 1000) * pixelsPerSecond,
  );
  const projectEndX = Math.round(leadingInset + activeSpanWidth);

  const majorStepSec =
    pixelsPerSecond >= 38
      ? 1
      : pixelsPerSecond >= 19
        ? 2
        : pixelsPerSecond >= 9
          ? 5
          : 10;
  const minorDivisions = pixelsPerSecond >= 72 ? 4 : 2;

  const { majorPath, minorPath, labels } = useMemo(() => {
    const majorSegments: string[] = [];
    const minorSegments: string[] = [];
    const labelList: Array<{ x: number; text: string }> = [];

    const majorY1 = height - 7;
    const minorY1 = height - 3.5;

    for (let sec = 0; sec <= displaySeconds; sec += majorStepSec) {
      const x = Math.round(leadingInset + sec * pixelsPerSecond);
      majorSegments.push(`M${x} ${majorY1}V${height}`);
      labelList.push({ x, text: formatDuration(sec * 1000) });

      if (sec < displaySeconds) {
        for (let sub = 1; sub < minorDivisions; sub += 1) {
          const subX = Math.round(
            x + (majorStepSec * pixelsPerSecond * sub) / minorDivisions,
          );
          minorSegments.push(`M${subX} ${minorY1}V${height}`);
        }
      }
    }

    return {
      majorPath: majorSegments.join(' '),
      minorPath: minorSegments.join(' '),
      labels: labelList,
    };
  }, [
    displaySeconds,
    height,
    leadingInset,
    majorStepSec,
    minorDivisions,
    pixelsPerSecond,
  ]);

  return (
    <View style={[styles.container, { width: totalWidth, height }]}>
      <Svg width={totalWidth} height={height} style={StyleSheet.absoluteFill}>
        {/* Active project span highlight */}
        {activeSpanWidth > 0 ? (
          <Rect
            x={leadingInset}
            y={0}
            width={activeSpanWidth}
            height={height}
            fill={colors.cardBackground}
            fillOpacity={0.72}
          />
        ) : null}

        {minorPath ? (
          <Path
            d={minorPath}
            stroke={colors.outlineVariant}
            strokeOpacity={0.9}
            strokeWidth={1}
          />
        ) : null}

        {majorPath ? (
          <Path
            d={majorPath}
            stroke={colors.outline}
            strokeOpacity={0.85}
            strokeWidth={1}
          />
        ) : null}

        {/* Origin 00:00 mark */}
        <Line
          x1={Math.round(leadingInset)}
          y1={0}
          x2={Math.round(leadingInset)}
          y2={height}
          stroke={colors.primary}
          strokeOpacity={0.35}
          strokeWidth={1}
        />

        {/* End-of-project duration cap */}
        {activeSpanWidth > 0 ? (
          <Line
            x1={projectEndX}
            y1={0}
            x2={projectEndX}
            y2={height}
            stroke={colors.primary}
            strokeOpacity={0.55}
            strokeWidth={1.5}
          />
        ) : null}
      </Svg>

      {labels.map(label => (
        <Text key={label.x} style={[styles.label, { left: label.x + 4 }]}>
          {label.text}
        </Text>
      ))}
    </View>
  );
}

export const TimelineRuler = React.memo(TimelineRulerBase);

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  label: {
    position: 'absolute',
    top: 2,
    ...typography.mono,
    fontSize: 8.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
