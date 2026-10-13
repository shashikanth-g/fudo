import React, { memo } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export type ChipVariant = 'default' | 'success' | 'danger' | 'primary' | 'muted';

export interface ChipProps {
  label: string;
  variant?: ChipVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  showDot?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const Chip = memo(function Chip({
  label,
  variant = 'default',
  icon,
  showDot,
  style,
  accessibilityLabel,
}: ChipProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const getVariantStyles = () => {
    switch (variant) {
      case 'success':
        return {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.success,
          textColor: colors.success,
        };
      case 'danger':
        return {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.danger,
          textColor: colors.danger,
        };
      case 'primary':
        return {
          backgroundColor: colors.primaryMuted,
          borderColor: colors.primary,
          textColor: colors.primary,
        };
      case 'muted':
        return {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.border,
          textColor: colors.textMuted,
        };
      case 'default':
      default:
        return {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.border,
          textColor: colors.text,
        };
    }
  };

  const { backgroundColor, borderColor, textColor } = getVariantStyles();

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor,
          borderColor,
          borderRadius: radius.full,
          paddingHorizontal: spacing.sm + 2,
          paddingVertical: spacing.xs,
        },
        style,
      ]}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel || label}
    >
      {showDot ? (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: textColor,
              borderRadius: radius.full,
              marginRight: spacing.xs,
            },
          ]}
        />
      ) : null}

      {icon ? (
        <Ionicons
          name={icon}
          size={12}
          color={textColor}
          style={{ marginRight: spacing.xs }}
        />
      ) : null}

      <Text
        style={[
          styles.text,
          {
            color: textColor,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.xs,
            lineHeight: typography.lineHeights.xs,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
  },
  text: {},
});
