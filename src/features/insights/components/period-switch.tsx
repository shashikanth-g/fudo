import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { InsightsPeriod } from '../types';

interface PeriodSwitchProps {
  period: InsightsPeriod;
  onChangePeriod: (period: InsightsPeriod) => void;
}

export const PeriodSwitch = memo(function PeriodSwitch({
  period,
  onChangePeriod,
}: PeriodSwitchProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceSubtle,
          borderRadius: radius.md,
          padding: spacing.xs,
        },
      ]}
      accessibilityRole="radiogroup"
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onChangePeriod(7)}
        accessibilityRole="radio"
        accessibilityState={{ selected: period === 7 }}
        accessibilityLabel={strings.owner.insights.period7Days}
        style={[
          styles.button,
          {
            backgroundColor: period === 7 ? colors.surface : 'transparent',
            borderRadius: radius.sm,
            shadowColor: period === 7 ? '#000000' : 'transparent',
            shadowOpacity: period === 7 ? 0.08 : 0,
            shadowOffset: { width: 0, height: 1 },
            shadowRadius: 2,
            elevation: period === 7 ? 1 : 0,
          },
        ]}
      >
        <Text
          style={[
            styles.label,
            {
              color: period === 7 ? colors.text : colors.textMuted,
              fontFamily:
                period === 7
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.owner.insights.period7Days}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onChangePeriod(30)}
        accessibilityRole="radio"
        accessibilityState={{ selected: period === 30 }}
        accessibilityLabel={strings.owner.insights.period30Days}
        style={[
          styles.button,
          {
            backgroundColor: period === 30 ? colors.surface : 'transparent',
            borderRadius: radius.sm,
            shadowColor: period === 30 ? '#000000' : 'transparent',
            shadowOpacity: period === 30 ? 0.08 : 0,
            shadowOffset: { width: 0, height: 1 },
            shadowRadius: 2,
            elevation: period === 30 ? 1 : 0,
          },
        ]}
      >
        <Text
          style={[
            styles.label,
            {
              color: period === 30 ? colors.text : colors.textMuted,
              fontFamily:
                period === 30
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.owner.insights.period30Days}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  button: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
