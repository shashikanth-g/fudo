import React, { memo, useCallback } from 'react';
import {
  Alert,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { useToggleFollow } from '../hooks';

export interface FollowButtonProps {
  userId: string;
  username?: string | null;
  isFollowing: boolean;
  isMe?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export const FollowButton = memo(function FollowButton({
  userId,
  username,
  isFollowing,
  isMe = false,
  size = 'md',
  style,
}: FollowButtonProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const toggleFollowMutation = useToggleFollow();

  const handlePress = useCallback(() => {
    if (toggleFollowMutation.isPending) return;

    if (isFollowing) {
      // Confirm unfollow
      const targetUser = username || 'user';
      const title = strings.social.unfollowConfirmTitle.replace('{username}', targetUser);
      Alert.alert(title, strings.social.unfollowConfirmMessage, [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.social.unfollow,
          style: 'destructive',
          onPress: () => {
            toggleFollowMutation.mutate({ userId, follow: false });
          },
        },
      ]);
    } else {
      // Follow directly
      toggleFollowMutation.mutate({ userId, follow: true });
    }
  }, [isFollowing, toggleFollowMutation, userId, username]);

  if (isMe) {
    return null;
  }

  const userHandle = username || 'user';
  const accessibilityLabel = isFollowing
    ? strings.social.followingAccessibility.replace('{username}', userHandle)
    : strings.social.followAccessibility.replace('{username}', userHandle);

  const isSmall = size === 'sm';

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isFollowing }}
      style={[
        styles.button,
        isSmall ? styles.buttonSmall : styles.buttonMedium,
        {
          backgroundColor: isFollowing ? 'transparent' : colors.primary,
          borderColor: isFollowing ? colors.border : colors.primary,
          borderRadius: radius.full,
          paddingHorizontal: isSmall ? spacing.md : spacing.xl,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: isFollowing ? colors.text : '#FFFFFF',
            fontFamily: typography.fontFamily.semiBold,
            fontSize: isSmall ? typography.sizes.xs : typography.sizes.sm,
          },
        ]}
      >
        {isFollowing ? strings.social.following : strings.social.follow}
      </Text>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonMedium: {
    height: 40,
    minWidth: 110,
  },
  buttonSmall: {
    height: 32,
    minWidth: 84,
  },
  text: {
    letterSpacing: 0.2,
  },
});

