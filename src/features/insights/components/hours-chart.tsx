import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { PlaceViewHoursRow } from '../types';
import { findBusiestHoursWindow, formatHour12 } from '../utils';

interface HoursChartProps {
  hours: PlaceViewHoursRow[];
}

const MAX_CHART_HEIGHT = 110;

export const HoursChart = memo(function HoursChart({ hours }: HoursChartProps) {
  const { colors, radius, spacing, typography } = useTheme();

  // Sort and complete 24 hours
  const { bars, maxViews, busiestWindow } = useMemo(() => {
    const lookup = new Array<number>(24).fill(0);
    let max = 0;

    for (const item of hours) {
      if (item.hour >= 0 && item.hour < 24) {
        lookup[item.hour] = item.views || 0;
        if ((item.views || 0) > max) {
          max = item.views || 0;
        }
      }
    }

    const windowInfo = findBusiestHoursWindow(hours);

    return {
      bars: lookup.map((views, h) => ({ hour: h, views })),
      maxViews: max,
      busiestWindow: windowInfo,
    };
  }, [hours]);

  const peakSentence = useMemo(() => {
    if (!busiestWindow) return null;
    return strings.owner.insights.hoursChart.peakSentence
      .replace('{start}', busiestWindow.start)
      .replace('{end}', busiestWindow.end);
  }, [busiestWindow]);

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
        {strings.owner.insights.hoursChart.title}
      </Text>

      {/* Peak sentence if views exist */}
      {peakSentence && (
        <Text
          style={[
            styles.sentence,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginTop: spacing.xs,
            },
          ]}
        >
          {peakSentence}
        </Text>
      )}

      {/* 24 Bars */}
      <View style={[styles.chartArea, { height: MAX_CHART_HEIGHT, marginTop: spacing.md }]}>
        <View style={styles.barsRow}>
          {bars.map((item) => {
            const ratio = maxViews > 0 ? item.views / maxViews : 0;
            const barHeight = Math.max(3, Math.round(ratio * (MAX_CHART_HEIGHT - 20)));
            const a11yLabel = `${formatHour12(item.hour)}: ${item.views} views`;

            return (
              <View
                key={item.hour}
                style={styles.barColumn}
                accessible
                accessibilityRole="text"
                accessibilityLabel={a11yLabel}
              >
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barHeight,
                        backgroundColor:
                          item.views > 0 ? colors.chartBar : colors.chartBarBg,
                        borderRadius: radius.sm / 2,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>

        {/* Labels under 6, 12, 18, 24 */}
        <View style={styles.axisLabelsRow}>
          <Text style={[styles.hourLabel, { color: colors.textMuted, fontFamily: typography.fontFamily.regular, fontSize: typography.sizes.xs - 2, left: '25%' }]}>
            6
          </Text>
          <Text style={[styles.hourLabel, { color: colors.textMuted, fontFamily: typography.fontFamily.regular, fontSize: typography.sizes.xs - 2, left: '50%' }]}>
            12
          </Text>
          <Text style={[styles.hourLabel, { color: colors.textMuted, fontFamily: typography.fontFamily.regular, fontSize: typography.sizes.xs - 2, left: '75%' }]}>
            18
          </Text>
          <Text style={[styles.hourLabel, { color: colors.textMuted, fontFamily: typography.fontFamily.regular, fontSize: typography.sizes.xs - 2, right: 0 }]}>
            24
          </Text>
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
  title: {},
  sentence: {
    lineHeight: 18,
  },
  chartArea: {
    width: '100%',
    justifyContent: 'flex-end',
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
    paddingHorizontal: 0.5,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  bar: {
    width: '80%',
    maxWidth: 10,
    minWidth: 2,
  },
  axisLabelsRow: {
    height: 16,
    marginTop: 4,
    position: 'relative',
    width: '100%',
  },
  hourLabel: {
    position: 'absolute',
    transform: [{ translateX: -8 }],
  },
});
