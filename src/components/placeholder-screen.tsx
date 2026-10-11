import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

interface PlaceholderScreenProps {
  title: string;
  description: string;
  iconName: keyof typeof Ionicons.glyphMap;
  badgeText?: string;
  subtitle?: string;
}

export function PlaceholderScreen({
  title,
  description,
  iconName,
  badgeText,
  subtitle,
}: PlaceholderScreenProps) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {/* Subtle warm icon badge */}
        <View
          style={[
            styles.iconWrapper,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.xl,
            },
          ]}
        >
          <Ionicons name={iconName} size={42} color={colors.primary} />
        </View>

        {badgeText ? (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: colors.primaryMuted,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {badgeText}
            </Text>
          </View>
        ) : null}

        <Text
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xxl,
              lineHeight: typography.lineHeights.xxl,
              marginTop: spacing.md,
            },
          ]}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                marginTop: spacing.xs,
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}

        <Text
          style={[
            styles.description,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.base,
              lineHeight: typography.lineHeights.base,
              marginTop: spacing.sm,
            },
          ]}
        >
          {description}
        </Text>

        {/* Feature status card demonstrating theme tokens */}
        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.lg,
              marginTop: spacing.xxl,
            },
          ]}
        >
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: colors.success,
                  borderRadius: radius.sm,
                },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              Module Connected • Ready for Features
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    textAlign: 'center',
  },
  iconWrapper: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  badge: {
    alignSelf: 'center',
    marginBottom: 8,
  },
  badgeText: {
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
  },
  statusCard: {
    width: '100%',
    borderWidth: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
  },
  statusText: {
    letterSpacing: 0.2,
  },
});
