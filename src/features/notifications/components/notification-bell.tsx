import React, { memo } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { useUnreadCount } from '../hooks';

export interface NotificationBellProps {
  style?: StyleProp<ViewStyle>;
  color?: string;
  backgroundColor?: string;
}

export const NotificationBell = memo(function NotificationBell({
  style,
  color,
  backgroundColor,
}: NotificationBellProps) {
  const router = useRouter();
  const { colors, radius, typography } = useTheme();
  const { data: unreadCount = 0 } = useUnreadCount();

  const count = typeof unreadCount === 'number' ? unreadCount : 0;
  const displayCount = count > 99 ? '99+' : count;

  const iconColor = color ?? colors.text;
  const buttonBg = backgroundColor ?? colors.surface;

  const accessibilityLabel =
    count > 0
      ? strings.notifications.bellWithUnreadAccessibility.replace(
          '{count}',
          String(displayCount)
        )
      : strings.notifications.bellAccessibility;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => router.push('/notifications' as Href)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.button,
        {
          backgroundColor: buttonBg,
          borderColor: colors.border,
          borderRadius: radius.full,
        },
        style,
      ]}
    >
      <Ionicons name="notifications-outline" size={22} color={iconColor} />
      {count > 0 && (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.danger,
              borderColor: colors.surface,
              borderRadius: radius.full,
            },
          ]}
          accessibilityLabel={strings.notifications.unreadBadge}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.badgeText,
              {
                fontFamily: typography.fontFamily.bold,
                fontSize: 10,
              },
            ]}
          >
            {displayCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    lineHeight: 12,
  },
});

