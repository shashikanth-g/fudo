import React, { memo, useCallback } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/avatar';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { OptimisticChatMessageItem } from '../types';
import { formatMessageTime } from '../utils/date-format';
import { PlaceCard } from './place-card';
import { PostCard } from './post-card';

export interface ReadReceiptInfo {
  text: string;
  accessibilityLabel: string;
}

interface MessageBubbleProps {
  message: OptimisticChatMessageItem;
  showTime?: boolean;
  onRetry?: (message: OptimisticChatMessageItem) => void;
  onUnsend?: (messageId: string) => void;
  onReport?: (message: OptimisticChatMessageItem) => void;
  isGroup?: boolean;
  showSenderHeader?: boolean;
  onPressSender?: (senderId: string) => void;
  readReceipt?: ReadReceiptInfo | null;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  showTime = true,
  onRetry,
  onUnsend,
  onReport,
  isGroup = false,
  showSenderHeader = false,
  onPressSender,
  readReceipt,
}: MessageBubbleProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const isMine = message.is_mine;
  const isFailed = message.sendingStatus === 'failed';
  const isSending = message.sendingStatus === 'sending';

  const timeLabel = formatMessageTime(message.created_at);

  const senderDisplayName =
    message.sender_display_name ||
    (message.sender_username ? `@${message.sender_username}` : strings.chat.defaultGroupTitle);

  const handleRetryPress = () => {
    if (isFailed && onRetry) {
      onRetry(message);
    }
  };

  const canUnsend = isMine && !isFailed && !isSending;
  const canReport =
    !isMine && (message.kind === 'text' || message.kind === 'post' || message.kind === 'place');
  const canLongPress = (isMine && canUnsend) || canReport;

  const handleLongPress = useCallback(() => {
    if (isMine) {
      if (!canUnsend || !onUnsend) return;

      Alert.alert(
        strings.chat.unsend,
        undefined,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.chat.unsendAction,
            style: 'destructive',
            onPress: () => {
              Alert.alert(
                strings.chat.unsendTitle,
                strings.chat.unsendConfirm,
                [
                  { text: strings.common.cancel, style: 'cancel' },
                  {
                    text: strings.chat.unsendAction,
                    style: 'destructive',
                    onPress: () => {
                      onUnsend(message.message_id);
                    },
                  },
                ]
              );
            },
          },
        ]
      );
    } else if (canReport && onReport) {
      Alert.alert(
        senderDisplayName,
        undefined,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.reports.reportMessage,
            onPress: () => {
              onReport(message);
            },
          },
        ]
      );
    }
  }, [
    isMine,
    canUnsend,
    onUnsend,
    canReport,
    onReport,
    message,
    senderDisplayName,
  ]);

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
      {/* Sender Header for Group Incoming Messages */}
      {isGroup && !isMine && showSenderHeader && (
        <TouchableOpacity
          activeOpacity={onPressSender ? 0.7 : 1}
          disabled={!onPressSender}
          onPress={() => onPressSender && onPressSender(message.sender_id)}
          style={styles.senderHeaderRow}
          accessibilityRole="button"
          accessibilityLabel={senderDisplayName}
        >
          <Avatar
            url={message.sender_avatar_url}
            name={senderDisplayName}
            size={20}
          />
          <Text
            numberOfLines={1}
            style={[
              styles.senderNameText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginLeft: spacing.xs,
              },
            ]}
          >
            {senderDisplayName}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        activeOpacity={canLongPress ? 0.9 : 1}
        onLongPress={canLongPress ? handleLongPress : undefined}
        delayLongPress={350}
        disabled={!canLongPress}
        accessibilityRole="none"
        accessibilityLabel={
          message.kind === 'text'
            ? `${isMine ? 'You said' : 'Message'}: ${message.body || ''}, ${timeLabel}`
            : undefined
        }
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
            messageId={message.message_id}
            postId={message.post_id}
            thumbnailUrl={message.post_thumbnail_url}
            mediaType={message.post_media_type}
            dishName={message.post_dish_name}
            placeName={message.post_place_name}
            isMine={isMine}
            onLongPress={canUnsend ? handleLongPress : undefined}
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
            onLongPress={canUnsend ? handleLongPress : undefined}
          />
        )}
      </TouchableOpacity>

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

      {/* Read Receipt (under the bubble's time, only when not sending/failed) */}
      {Boolean(readReceipt && !isSending && !isFailed) && (
        <View style={styles.readReceiptContainer}>
          <Text
            accessibilityRole="text"
            accessibilityLabel={readReceipt?.accessibilityLabel}
            style={[
              styles.readReceiptText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs - 1,
                marginTop: 1,
              },
            ]}
          >
            {readReceipt?.text}
          </Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
  },
  senderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    paddingLeft: 2,
  },
  senderNameText: {
    maxWidth: 220,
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
  readReceiptContainer: {
    marginTop: 1,
  },
  readReceiptText: {},
});
