import React, { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { DailyMetricType, PlaceInsightsDailyRow } from '../types';
import { formatDayLabel, formatMetricNumber } from '../utils';

interface BarChartProps {
  daily: PlaceInsightsDailyRow[];
  periodDays: number;
}

const METRIC_CHIPS: { id: DailyMetricType; label: string }[] = [
  { id: 'views', label: strings.owner.insights.dailyChart.viewsChip },
  { id: 'directions', label: strings.owner.insights.dailyChart.directionsChip },
  { id: 'saves', label: strings.owner.insights.dailyChart.savesChip },
  { id: 'yums', label: strings.owner.insights.dailyChart.yumsChip },
];

const MAX_CHART_HEIGHT = 140;

export const BarChart = memo(function BarChart({
  daily,
  periodDays,
}: BarChartProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const [selectedMetric, setSelectedMetric] = useState<DailyMetricType>('views');

  // Compute total and maximum for scaling
  const { total, maxValue, values } = useMemo(() => {
    let sum = 0;
    let max = 0;
    const vals = daily.map((row) => {
      const val = row[selectedMetric] ?? 0;
      sum += val;
      if (val > max) max = val;
      return {
        day: row.day,
        value: val,
      };
    });
    return { total: sum, maxValue: max, values: vals };
  }, [daily, selectedMetric]);

  const activeChipLabel = useMemo(() => {
    return METRIC_CHIPS.find(c => c.id === selectedMetric)?.label ?? 'Views';
  }, [selectedMetric]);

  const chartTitle = strings.owner.insights.dailyChart.title.replace('{metric}', activeChipLabel);
  const totalText = strings.owner.insights.dailyChart.total.replace(
    '{count}',
    formatMetricNumber(total)
  );

  // Label indices: first, middle, last
  const labelIndices = useMemo(() => {
    const len = values.length;
    if (len === 0) return new Set<number>();
    const first = 0;
    const last = len - 1;
    const middle = Math.floor(len / 2);
    return new Set([first, middle, last]);
  }, [values.length]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      {/* Metric Selector Chips */}
      <View style={styles.chipsRow}>
        {METRIC_CHIPS.map((chip) => {
          const isSelected = selectedMetric === chip.id;
          return (
            <TouchableOpacity
              key={chip.id}
              activeOpacity={0.7}
              onPress={() => setSelectedMetric(chip.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${chip.label} metric`}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? colors.primaryMuted : colors.surfaceSubtle,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: isSelected ? colors.primary : colors.textMuted,
                    fontFamily: isSelected
                      ? typography.fontFamily.semiBold
                      : typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Header: Title and Total */}
      <View style={[styles.headerRow, { marginTop: spacing.md }]}>
        <Text
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {chartTitle}
        </Text>
        <Text
          style={[
            styles.total,
            {
              color: colors.primary,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {totalText}
        </Text>
      </View>

      {/* Bars Container */}
      <View style={[styles.chartArea, { height: MAX_CHART_HEIGHT, marginTop: spacing.md }]}>
        <View style={styles.barsRow}>
          {values.map((item, index) => {
            const isToday = index === values.length - 1;
            const barHeightRatio = maxValue > 0 ? item.value / maxValue : 0;
            const barHeight = Math.max(
              4,
              Math.round(barHeightRatio * (MAX_CHART_HEIGHT - 20))
            );

            const dayLabel = formatDayLabel(item.day, periodDays);
            const a11yBarLabel = `${dayLabel}, ${item.value} ${activeChipLabel.toLowerCase()}`;

            return (
              <View
                key={item.day}
                style={styles.barColumn}
                accessible
                accessibilityRole="text"
                accessibilityLabel={a11yBarLabel}
              >
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barHeight,
                        backgroundColor: isToday
                          ? colors.chartBarHighlight
                          : item.value > 0
                          ? colors.chartBar
                          : colors.chartBarBg,
                        borderRadius: radius.sm / 2,
                      },
                    ]}
                  />
                </View>

                {/* Axis Labels under first, middle, last bars */}
                <View style={styles.labelContainer}>
                  {labelIndices.has(index) ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.axisLabel,
                        {
                          color: isToday ? colors.primary : colors.textMuted,
                          fontFamily: isToday
                            ? typography.fontFamily.semiBold
                            : typography.fontFamily.regular,
                          fontSize: typography.sizes.xs - 2,
                        },
                      ]}
                    >
                      {dayLabel}
                    </Text>
                  ) : (
                    <View style={styles.emptyLabelPlaceholder} />
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    width: '100%',
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  chip: {
    borderWidth: 1,
  },
  chipText: {},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {},
  total: {},
  chartArea: {
    justifyContent: 'flex-end',
    width: '100%',
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    paddingHorizontal: 1,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  bar: {
    width: '75%',
    maxWidth: 24,
    minWidth: 4,
  },
  labelContainer: {
    height: 18,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  axisLabel: {
    textAlign: 'center',
  },
  emptyLabelPlaceholder: {
    height: 12,
  },
});
