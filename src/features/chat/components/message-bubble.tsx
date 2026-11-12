import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { OptimisticChatMessageItem } from '../types';
import { formatMessageTime } from '../utils/date-format';
import { PlaceCard } from './place-card';
import { PostCard } from './post-card';

interface MessageBubbleProps {
  message: OptimisticChatMessageItem;
  showTime?: boolean;
  onRetry?: (message: OptimisticChatMessageItem) => void;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  showTime = true,
  onRetry,
}: MessageBubbleProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const isMine = message.is_mine;
  const isFailed = message.sendingStatus === 'failed';
  const isSending = message.sendingStatus === 'sending';

  const timeLabel = formatMessageTime(message.created_at);

  const handleRetryPress = () => {
    if (isFailed && onRetry) {
      onRetry(message);
    }
  };

  return (
    <View
      style={[
        styles.outerContainer,
        {
          alignItems: isMine ? 'flex-end' : 'flex-start',
          marginVertical: 3,
          paddingHorizontal: spacing.md,
        },
      ]}
    >
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isMine ? colors.chatBubbleMine : colors.chatBubbleOther,
            borderColor: isMine ? 'transparent' : colors.border,
            borderWidth: isMine ? 0 : 1,
            borderRadius: radius.lg,
            borderBottomRightRadius: isMine ? radius.sm : radius.lg,
            borderBottomLeftRadius: isMine ? radius.lg : radius.sm,
            paddingHorizontal: message.kind === 'text' ? spacing.md : spacing.xs,
            paddingVertical: message.kind === 'text' ? spacing.sm + 2 : spacing.xs,
            maxWidth: '82%',
          },
        ]}
      >
        {/* Caption body for post/place card if present */}
        {Boolean(message.body) && message.kind !== 'text' && (
          <Text
            style={[
              styles.captionText,
              {
                color: isMine ? colors.chatBubbleMineText : colors.chatBubbleOtherText,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                paddingHorizontal: spacing.sm,
                paddingTop: spacing.xs,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {message.body}
          </Text>
        )}

        {/* Text Kind */}
        {message.kind === 'text' && Boolean(message.body) && (
          <Text
            style={[
              styles.bodyText,
              {
                color: isMine ? colors.chatBubbleMineText : colors.chatBubbleOtherText,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.base,
                lineHeight: typography.lineHeights.base,
              },
            ]}
          >
            {message.body}
          </Text>
        )}

        {/* Post Kind */}
        {message.kind === 'post' && (
          <PostCard
            postId={message.post_id}
            thumbnailUrl={message.post_thumbnail_url}
            mediaType={message.post_media_type}
            dishName={message.post_dish_name}
            placeName={message.post_place_name}
            isMine={isMine}
          />
        )}

        {/* Place Kind */}
        {message.kind === 'place' && (
          <PlaceCard
            placeId={message.place_id}
            placeName={message.place_name}
            placeType={message.place_type}
            coverUrl={message.place_cover_url}
            ratingAvg={message.place_rating_avg}
            ratingCount={message.place_rating_count}
            priceTier={message.place_price_tier}
            isMine={isMine}
          />
        )}
      </View>

      {/* Status & Time */}
      <View style={[styles.metaRow, { marginTop: 2 }]}>
        {isSending && (
          <Text
            style={[
              styles.statusText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs - 1,
                marginRight: spacing.xs,
              },
            ]}
          >
            {strings.chat.sending}
          </Text>
        )}

        {isFailed && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleRetryPress}
            style={styles.retryButton}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.failedToSend}
          >
            <Ionicons
              name="alert-circle"
              size={12}
              color={colors.danger}
              style={{ marginRight: 2 }}
            />
            <Text
              style={[
                styles.failedText,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs - 1,
                  marginRight: spacing.xs,
                },
              ]}
            >
              {strings.chat.failedToSend}
            </Text>
          </TouchableOpacity>
        )}

        {showTime && Boolean(timeLabel) && (
          <Text
            style={[
              styles.timeText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs - 1,
              },
            ]}
          >
            {timeLabel}
          </Text>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
  },
  bubble: {},
  bodyText: {},
  captionText: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {},
  statusText: {},
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  failedText: {},
});
