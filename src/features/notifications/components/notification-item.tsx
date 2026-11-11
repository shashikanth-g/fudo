import React, { memo, useCallback, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { strings } from '@/config';
import { formatTimeAgo } from '@/features/engagement';
import { useOpenProfile, useToggleFollow } from '@/features/social';
import { useTheme } from '@/theme';
import { GetNotificationsResult } from '../types';

export interface NotificationItemProps {
  item: GetNotificationsResult;
  onPress: (item: GetNotificationsResult) => void;
  onDelete: (notificationId: string) => void;
}

export const NotificationItem = memo(function NotificationItem({
  item,
  onPress,
  onDelete,
}: NotificationItemProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const openProfile = useOpenProfile();
  const toggleFollowMutation = useToggleFollow();

  const [isFollowing, setIsFollowing] = useState(item.is_following_actor);

  const actorName =
    item.actor_display_name || item.actor_username || 'Someone';

  const timeAgo = formatTimeAgo(item.created_at);

  const handlePressActor = useCallback(() => {
    openProfile(item.actor_id);
  }, [openProfile, item.actor_id]);

  const handleRowPress = useCallback(() => {
    onPress(item);
  }, [onPress, item]);

  const handleLongPress = useCallback(() => {
    Alert.alert(
      strings.notifications.deleteTitle,
      strings.notifications.deleteConfirm,
      [
        { text: strings.notifications.cancel, style: 'cancel' },
        {
          text: strings.notifications.deleteAction,
          style: 'destructive',
          onPress: () => {
            onDelete(item.notification_id);
          },
        },
      ]
    );
  }, [item.notification_id, onDelete]);

  const handleFollowBack = useCallback(() => {
    setIsFollowing(true);
    toggleFollowMutation.mutate(
      { userId: item.actor_id, follow: true },
      {
        onError: () => {
          setIsFollowing(false);
        },
      }
    );
  }, [item.actor_id, toggleFollowMutation]);

  // Render message content with bold actor name
  const renderMessage = () => {
    const boldName = (
      <Text
        onPress={handlePressActor}
        style={[
          styles.actorNameBold,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
          },
        ]}
      >
        {actorName}
      </Text>
    );

    switch (item.type) {
      case 'yum':
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} gave your post a Yum
          </Text>
        );

      case 'comment': {
        const cleanComment = (item.comment_body || '')
          .replace(/[\r\n]+/g, ' ')
          .trim();
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} commented: &quot;{cleanComment}&quot;
          </Text>
        );
      }

      case 'follow':
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} started following you
          </Text>
        );

      case 'review': {
        const placeName = item.place_name || 'your place';
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} reviewed{' '}
            <Text
              style={{
                fontFamily: typography.fontFamily.semiBold,
              }}
            >
              {placeName}
            </Text>
          </Text>
        );
      }

      case 'review_reply': {
        const placeName = item.place_name || 'a place';
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} replied to your review of{' '}
            <Text
              style={{
                fontFamily: typography.fontFamily.semiBold,
              }}
            >
              {placeName}
            </Text>
          </Text>
        );
      }

      default:
        return (
          <Text
            numberOfLines={2}
            style={[
              styles.messageText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {boldName} interacted with you
          </Text>
        );
    }
  };

  const isFollowNotification = item.type === 'follow';

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handleRowPress}
      onLongPress={handleLongPress}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${actorName}, ${timeAgo}`}
      style={[
        styles.rowContainer,
        {
          backgroundColor: item.is_read ? colors.surface : colors.primaryMuted,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          borderBottomColor: colors.border,
        },
      ]}
    >
      {/* Unread dot */}
      <View style={styles.dotContainer}>
        {!item.is_read ? (
          <View
            style={[
              styles.unreadDot,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
              },
            ]}
            accessibilityLabel={strings.notifications.unreadBadge}
          />
        ) : (
          <View style={styles.dotPlaceholder} />
        )}
      </View>

      {/* Actor Avatar */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={handlePressActor}
        accessibilityRole="button"
        accessibilityLabel={`${actorName} avatar`}
        style={styles.avatarTouchable}
      >
        <Avatar
          url={item.actor_avatar_url}
          name={actorName}
          size="md"
        />
        {item.actor_is_verified && (
          <View
            style={[
              styles.verifiedBadge,
              {
                backgroundColor: colors.primary,
                borderColor: colors.surface,
              },
            ]}
          >
            <Ionicons name="checkmark" size={8} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>

      {/* Message & Time */}
      <View style={[styles.contentWrapper, { marginLeft: spacing.sm }]}>
        {renderMessage()}
        {timeAgo ? (
          <Text
            style={[
              styles.timeText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {timeAgo}
          </Text>
        ) : null}
      </View>

      {/* Right Column: Follow Back Button or Post Thumbnail */}
      {isFollowNotification ? (
        <View style={styles.rightActionContainer}>
          {!isFollowing ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleFollowBack}
              accessibilityRole="button"
              accessibilityLabel={strings.notifications.followBack}
              style={[
                styles.followBackButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.followBackText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.notifications.followBack}
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.followingPill,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.followingText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.notifications.following}
              </Text>
            </View>
          )}
        </View>
      ) : item.post_thumbnail_url ? (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleRowPress}
          style={[styles.thumbnailWrapper, { borderRadius: radius.md }]}
        >
          <Image
            source={{ uri: item.post_thumbnail_url }}
            style={styles.thumbnailImage}
            contentFit="cover"
            transition={200}
          />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          activeOpacity={0.6}
          onPress={handleLongPress}
          accessibilityRole="button"
          accessibilityLabel={strings.notifications.deleteTitle}
          style={styles.moreButton}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={16}
            color={colors.textMuted}
          />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dotContainer: {
    width: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
  },
  dotPlaceholder: {
    width: 8,
    height: 8,
  },
  avatarTouchable: {
    position: 'relative',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  messageText: {
    lineHeight: 18,
  },
  actorNameBold: {},
  timeText: {},
  rightActionContainer: {
    marginLeft: 8,
  },
  followBackButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  followBackText: {},
  followingPill: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingText: {},
  thumbnailWrapper: {
    width: 44,
    height: 44,
    overflow: 'hidden',
    marginLeft: 8,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  moreButton: {
    padding: 6,
    marginLeft: 4,
  },
});
