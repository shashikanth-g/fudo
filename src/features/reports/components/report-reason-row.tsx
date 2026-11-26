import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ReportReason } from '../types';

export interface ReportReasonRowProps {
  reason: ReportReason;
  selected: boolean;
  onSelect: () => void;
}

export const ReportReasonRow = memo(function ReportReasonRow({
  reason,
  selected,
  onSelect,
}: ReportReasonRowProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const reasonInfo = strings.reports.reasons[reason] ?? {
    title: reason,
    description: '',
  };

  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      activeOpacity={0.7}
      onPress={onSelect}
      style={[
        styles.container,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.surfaceSubtle : colors.surface,
          borderRadius: radius.md,
          paddingVertical: spacing.sm + 2,
          paddingHorizontal: spacing.md,
          marginBottom: spacing.xs,
        },
      ]}
    >
      <View
        style={[
          styles.radioCircle,
          {
            borderColor: selected ? colors.primary : colors.border,
          },
        ]}
      >
        {selected && (
          <View
            style={[
              styles.radioDot,
              {
                backgroundColor: colors.primary,
              },
            ]}
          />
        )}
      </View>
      <View style={styles.textContainer}>
        <Text
          style={{
            color: colors.text,
            fontFamily: selected
              ? typography.fontFamily.semiBold
              : typography.fontFamily.regular,
            fontSize: typography.sizes.sm,
            lineHeight: typography.lineHeights.sm,
          }}
        >
          {reasonInfo.title}
        </Text>
        {reasonInfo.description ? (
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              lineHeight: typography.lineHeights.xs,
              marginTop: 2,
            }}
          >
            {reasonInfo.description}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  textContainer: {
    flex: 1,
  },
});
