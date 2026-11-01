import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface AdminHeaderProps {
  title: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
}

export function AdminHeader({
  title,
  showBackButton = true,
  onBackPress,
  rightAction,
}: AdminHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/profile' as Href);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.md,
          paddingTop: Math.max(insets.top, spacing.sm),
          paddingBottom: spacing.sm,
        },
      ]}
    >
      <View style={styles.leftRow}>
        {showBackButton && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.backBtn, { marginRight: spacing.sm }]}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        )}

        <View style={styles.titleColumn}>
          <View style={styles.titleBadgeRow}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[
                styles.title,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {title}
            </Text>

            <View
              style={[
                styles.adminBadge,
                {
                  backgroundColor: colors.primaryMuted,
                  borderColor: colors.primary,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 3,
                  paddingVertical: 1,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              <Ionicons
                name="shield-checkmark"
                size={11}
                color={colors.primary}
                style={{ marginRight: 2 }}
              />
              <Text
                style={[
                  styles.adminBadgeText,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: 10,
                  },
                ]}
              >
                {strings.admin.badge.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {rightAction && <View style={styles.rightAction}>{rightAction}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backBtn: {
    padding: 4,
  },
  titleColumn: {
    flex: 1,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flexShrink: 1,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    flexShrink: 0,
  },
  adminBadgeText: {
    letterSpacing: 0.5,
  },
  rightAction: {
    marginLeft: 8,
    flexShrink: 0,
  },
});
