import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@/theme';
import { formatCompactCount } from '@/utils/format';

export interface StatItemProps {
  value: number;
  label: string;
  onPress?: () => void;
  accessibilityHint?: string;
}

export const StatItem = memo(function StatItem({
  value,
  label,
  onPress,
  accessibilityHint,
}: StatItemProps) {
  const { colors, typography } = useTheme();
  const displayValue = value > 999 ? formatCompactCount(value) : value.toString();

  const content = (
    <View style={styles.container}>
      <Text
        style={[
          styles.value,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.lg,
          },
        ]}
      >
        {displayValue}
      </Text>
      <Text
        style={[
          styles.label,
          {
            color: colors.textMuted,
            fontFamily: typography.fontFamily.regular,
            fontSize: typography.sizes.xs,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityHint={accessibilityHint}
        style={styles.touchable}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
  },
  touchable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    letterSpacing: 0.2,
  },
  label: {
    marginTop: 2,
    letterSpacing: 0.2,
  },
});

