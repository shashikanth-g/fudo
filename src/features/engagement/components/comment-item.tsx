import React, { memo, useCallback } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/avatar';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useTheme } from '@/theme';
import { PostCommentItem } from '../types';
import { formatTimeAgo } from '../utils';

export interface CommentItemProps {
  comment: PostCommentItem;
  onDelete: (commentId: string) => void;
  onReport?: (comment: PostCommentItem) => void;
  onPressAuthor?: (userId: string) => void;
}

export const CommentItem = memo(function CommentItem({
  comment,
  onDelete,
  onReport,
  onPressAuthor,
}: CommentItemProps) {
  const { colors, spacing, typography } = useTheme();
  const { user } = useSession();
  const currentUserId = user?.id;
  const canReport = Boolean(currentUserId) && currentUserId !== comment.author_id;

  const authorName = comment.author_display_name || comment.author_username || 'User';
  const authorHandle = comment.author_username ? `@${comment.author_username}` : '';
  const timeAgo = formatTimeAgo(comment.created_at);

  const handleDeletePress = useCallback(() => {
    Alert.alert(
      strings.engagement.deleteCommentConfirmTitle,
      strings.engagement.deleteCommentConfirmMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.engagement.deleteComment,
          style: 'destructive',
          onPress: () => onDelete(comment.comment_id),
        },
      ]
    );
  }, [comment.comment_id, onDelete]);

  return (
    <View style={[styles.container, { paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
      <TouchableOpacity
        activeOpacity={0.7}
        disabled={!onPressAuthor}
        onPress={() => onPressAuthor?.(comment.author_id)}
        accessibilityRole="button"
        accessibilityLabel={`${authorName} avatar`}
      >
        <Avatar
          url={comment.author_avatar_url}
          name={authorName}
          size="sm"
        />
      </TouchableOpacity>

      <View style={[styles.contentWrapper, { marginLeft: spacing.sm }]}>
        {/* Author metadata header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={!onPressAuthor}
            onPress={() => onPressAuthor?.(comment.author_id)}
            style={styles.authorMeta}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.authorName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {authorName}
            </Text>

            {comment.author_is_verified && (
              <Ionicons
                name="checkmark-circle"
                size={14}
                color={colors.primary}
                style={styles.verifiedIcon}
              />
            )}

            {Boolean(authorHandle) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.authorHandle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: 4,
                  },
                ]}
              >
                {authorHandle}
              </Text>
            )}

            {Boolean(timeAgo) && (
              <Text
                style={[
                  styles.timeAgo,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: 4,
                  },
                ]}
              >
                {`• ${timeAgo}`}
              </Text>
            )}
          </TouchableOpacity>

          {/* Delete trash button (only when can_delete is true) or Report button */}
          {comment.can_delete ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleDeletePress}
              accessibilityRole="button"
              accessibilityLabel={strings.engagement.deleteComment}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.trashTouchable}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : canReport ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onReport?.(comment)}
              accessibilityRole="button"
              accessibilityLabel="Report comment"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.trashTouchable}
            >
              <Ionicons name="ellipsis-horizontal" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Comment body text */}
        <Text
          style={[
            styles.bodyText,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: 2,
            },
          ]}
        >
          {comment.body}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
  },
  contentWrapper: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    flex: 1,
  },
  authorName: {
    marginRight: 2,
  },
  verifiedIcon: {
    marginRight: 2,
  },
  authorHandle: {
    flexShrink: 1,
  },
  timeAgo: {
    flexShrink: 0,
  },
  trashTouchable: {
    paddingLeft: 8,
  },
  bodyText: {
    lineHeight: 18,
  },
});

