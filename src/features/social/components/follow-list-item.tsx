import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/avatar';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { FollowListItem } from '../types';
import { useOpenProfile } from '../utils/open-profile';
import { FollowButton } from './follow-button';

export interface FollowListItemProps {
  item: FollowListItem;
}

export const FollowListItemComponent = memo(function FollowListItemComponent({
  item,
}: FollowListItemProps) {
  const { colors, spacing, typography } = useTheme();
  const openProfile = useOpenProfile();

  const handlePress = useCallback(() => {
    openProfile(item.user_id);
  }, [item.user_id, openProfile]);

  const displayName = item.display_name?.trim() || item.username;
  const usernameHandle = `@${item.username}`;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${displayName}, ${usernameHandle}`}
      style={[
        styles.row,
        {
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <Avatar
        url={item.avatar_url}
        name={displayName}
        size="md"
      />

      <View style={[styles.infoWrapper, { marginLeft: spacing.md }]}>
        <View style={styles.nameRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.displayName,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {displayName}
          </Text>
          {item.is_verified && (
            <Ionicons
              name="checkmark-circle"
              size={15}
              color={colors.primary}
              style={{ marginLeft: spacing.xs }}
              accessibilityLabel={strings.profile.verifiedBadge}
            />
          )}
        </View>

        <Text
          numberOfLines={1}
          style={[
            styles.username,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginTop: 1,
            },
          ]}
        >
          {usernameHandle}
        </Text>
      </View>

      {/* Follow Action Button */}
      {!item.is_me && (
        <View style={[styles.buttonWrapper, { marginLeft: spacing.sm }]}>
          <FollowButton
            userId={item.user_id}
            username={item.username}
            isFollowing={item.is_following}
            isMe={item.is_me}
            size="sm"
          />
        </View>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  displayName: {
    letterSpacing: 0.2,
  },
  username: {
    letterSpacing: 0.2,
  },
  buttonWrapper: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});

