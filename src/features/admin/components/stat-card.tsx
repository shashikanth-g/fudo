import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export interface StatCardProps {
  label: string;
  value: number;
  iconName: keyof typeof Ionicons.glyphMap;
  isPendingHighlight?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export function StatCard({
  label,
  value,
  iconName,
  isPendingHighlight = false,
  onPress,
  accessibilityLabel,
}: StatCardProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const isHighlighted = isPendingHighlight && value > 0;
  const isTappable = Boolean(onPress);

  const Container = isTappable ? TouchableOpacity : View;

  return (
    <Container
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole={isTappable ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel || `${label}: ${value}`}
      style={[
        styles.card,
        {
          backgroundColor: isHighlighted ? colors.primaryMuted : colors.surface,
          borderColor: isHighlighted ? colors.primary : colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrapper,
            {
              backgroundColor: isHighlighted ? colors.primary : colors.surfaceSubtle,
              borderRadius: radius.full,
              padding: spacing.xs + 2,
            },
          ]}
        >
          <Ionicons
            name={iconName}
            size={18}
            color={isHighlighted ? '#FFFFFF' : colors.primary}
          />
        </View>

        {isHighlighted && (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.xs + 4,
                paddingVertical: 2,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.bold,
                  fontSize: 10,
                },
              ]}
            >
              ACTION NEEDED
            </Text>
          </View>
        )}
      </View>

      <Text
        style={[
          styles.value,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.xxl,
            marginTop: spacing.sm,
          },
        ]}
      >
        {value.toLocaleString()}
      </Text>

      <View style={styles.bottomRow}>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              color: isHighlighted ? colors.text : colors.textMuted,
              fontFamily: isHighlighted
                ? typography.fontFamily.semiBold
                : typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginTop: 2,
              flex: 1,
            },
          ]}
        >
          {label}
        </Text>
        {isTappable && (
          <Ionicons
            name="chevron-forward"
            size={14}
            color={isHighlighted ? colors.primary : colors.textMuted}
          />
        )}
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    flex: 1,
    minWidth: '45%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    letterSpacing: 0.5,
  },
  value: {
    lineHeight: 32,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {},
});
