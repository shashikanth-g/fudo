import React, { memo, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { formatTimeAgo } from '@/features/engagement/utils/format-time-ago';
import { useTheme } from '@/theme';
import { ConversationListItem } from '../types';
import { GroupAvatar } from './group-avatar';

interface ConversationItemProps {
  item: ConversationListItem;
  onPress: (item: ConversationListItem) => void;
  onLeave: (conversationId: string) => void;
  onBlock?: (userId: string, username: string) => void;
  isRequestTab?: boolean;
  onAcceptRequest?: (conversationId: string) => void;
  onDeclineRequest?: (conversationId: string, username: string) => void;
  isActionLoading?: boolean;
}

export const ConversationItem = memo(function ConversationItem({
  item,
  onPress,
  onLeave,
  onBlock,
  isRequestTab = false,
  onAcceptRequest,
  onDeclineRequest,
  isActionLoading = false,
}: ConversationItemProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const isUnread = item.unread_count > 0;
  const isDirect = item.kind === 'direct';

  const title = isDirect
    ? item.other_display_name || (item.other_username ? `@${item.other_username}` : 'User')
    : item.title || strings.chat.tabTitle;

  const preview = item.last_message_preview || strings.chat.emptyChatsTitle;
  const timeLabel = item.last_message_at ? formatTimeAgo(item.last_message_at) : '';

  const handleLongPress = useCallback(() => {
    const options: {
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      {
        text: strings.common.cancel,
        style: 'cancel',
      },
      {
        text: isDirect ? strings.chat.leaveChat : strings.chat.leaveGroup,
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            isDirect ? strings.chat.leaveChatTitle : strings.chat.leaveGroupTitle,
            isDirect ? strings.chat.leaveChatMessage : strings.chat.leaveGroupMessage,
            [
              { text: strings.common.cancel, style: 'cancel' },
              {
                text: isDirect ? strings.chat.leaveChatConfirm : strings.chat.leaveGroupConfirm,
                style: 'destructive',
                onPress: () => onLeave(item.conversation_id),
              },
            ]
          );
        },
      },
    ];

    if (isDirect && item.other_user_id && item.other_username && onBlock) {
      options.push({
        text: strings.chat.blockUser.replace('{username}', item.other_username),
        style: 'destructive',
        onPress: () => {
          const username = item.other_username ?? '';
          Alert.alert(
            strings.chat.blockUserTitle.replace('{username}', username),
            strings.chat.blockUserMessage,
            [
              { text: strings.common.cancel, style: 'cancel' },
              {
                text: strings.chat.blockUserConfirm,
                style: 'destructive',
                onPress: () => onBlock(item.other_user_id!, username),
              },
            ]
          );
        },
      });
    }

    Alert.alert(title, undefined, options);
  }, [item, isDirect, title, onLeave, onBlock]);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress(item)}
      onLongPress={isRequestTab ? undefined : handleLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${preview}, ${timeLabel}${isUnread ? `, ${item.unread_count} unread` : ''}`}
      style={[
        styles.container,
        {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
          backgroundColor: colors.background,
        },
      ]}
    >
      {/* Avatar with optional verified badge */}
      <View style={styles.avatarContainer}>
        {!isDirect ? (
          <GroupAvatar url={item.group_avatar_url} size={48} />
        ) : item.other_avatar_url ? (
          <Image
            source={{ uri: item.other_avatar_url }}
            style={[
              styles.avatar,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
              },
            ]}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.avatarPlaceholder,
              {
                backgroundColor: colors.primaryMuted,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons
              name="person"
              size={24}
              color={colors.primary}
            />
          </View>
        )}

        {isDirect && Boolean(item.other_is_verified) && (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
          </View>
        )}
      </View>

      {/* Title, Preview, and Unread Count */}
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: isUnread
                  ? typography.fontFamily.bold
                  : typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {title}
          </Text>

          {Boolean(timeLabel) && (
            <Text
              style={[
                styles.time,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              {timeLabel}
            </Text>
          )}
        </View>

        <View style={styles.previewRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.preview,
              {
                color: isUnread ? colors.text : colors.textMuted,
                fontFamily: isUnread
                  ? typography.fontFamily.medium
                  : typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                flex: 1,
              },
            ]}
          >
            {preview}
          </Text>

          {isUnread && (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: colors.chatBadge,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 2,
                  marginLeft: spacing.sm,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: colors.chatBadgeText,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {item.unread_count > 99 ? '99+' : item.unread_count}
              </Text>
            </View>
          )}
        </View>

        {isRequestTab && (
          <View style={[styles.requestActionsRow, { marginTop: spacing.xs + 2 }]}>
            {isActionLoading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginVertical: spacing.xs }}
              />
            ) : (
              <View style={styles.buttonsContainer}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => onAcceptRequest?.(item.conversation_id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${strings.chat.accept} ${title}`}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: colors.primary,
                      borderRadius: radius.full,
                      paddingVertical: spacing.xs + 2,
                      paddingHorizontal: spacing.md,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color: '#FFFFFF',
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.chat.accept}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    onDeclineRequest?.(
                      item.conversation_id,
                      item.other_username ?? ''
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${strings.chat.decline} ${title}`}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.full,
                      paddingVertical: spacing.xs + 2,
                      paddingHorizontal: spacing.md,
                      marginLeft: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.chat.decline}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 50,
    height: 50,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#FFFFFF',
    borderRadius: 7,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  title: {
    flex: 1,
  },
  time: {},
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  preview: {},
  badge: {
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    lineHeight: Platform.select({ ios: 16, default: 18 }),
  },
  requestActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  buttonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {},
});

