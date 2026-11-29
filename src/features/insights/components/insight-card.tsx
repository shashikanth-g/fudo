import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { calculateChange, formatMetricNumber } from '../utils';

interface InsightCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  currentValue: number;
  previousValue: number;
}

export const InsightCard = memo(function InsightCard({
  icon,
  label,
  currentValue,
  previousValue,
}: InsightCardProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const formattedValue = useMemo(() => {
    return formatMetricNumber(currentValue);
  }, [currentValue]);

  const change = useMemo(() => {
    return calculateChange(currentValue, previousValue);
  }, [currentValue, previousValue]);

  const changeColor = useMemo(() => {
    if (change.type === 'positive') return colors.trendPositive;
    if (change.type === 'negative') return colors.trendNegative;
    return colors.textMuted;
  }, [change.type, colors]);

  const changeIcon = useMemo(() => {
    if (change.type === 'positive') return 'arrow-up';
    if (change.type === 'negative') return 'arrow-down';
    return null;
  }, [change.type]);

  const a11yLabel = `${label}: ${formattedValue}, change ${change.label} versus previous period`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={a11yLabel}
    >
      {/* Header: Icon and Label */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconWrapper,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
            },
          ]}
        >
          <Ionicons name={icon} size={16} color={colors.primary} />
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginLeft: spacing.xs + 2,
            },
          ]}
        >
          {label}
        </Text>
      </View>

      {/* Main Metric Value */}
      <Text
        numberOfLines={1}
        style={[
          styles.bigNumber,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.xxl,
            marginTop: spacing.sm,
          },
        ]}
      >
        {formattedValue}
      </Text>

      {/* Change versus previous period */}
      <View style={[styles.changeRow, { marginTop: spacing.xs }]}>
        {changeIcon && (
          <Ionicons
            name={changeIcon}
            size={12}
            color={changeColor}
            style={{ marginRight: 2 }}
          />
        )}
        <Text
          style={[
            styles.changeText,
            {
              color: changeColor,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.xs,
            },
          ]}
        >
          {change.label}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    flex: 1,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrapper: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
  },
  bigNumber: {
    letterSpacing: -0.5,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  changeText: {
    letterSpacing: -0.2,
  },
});
