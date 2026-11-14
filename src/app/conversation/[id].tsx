import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Href, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { dedupeMessages } from '@/lib/dedupe';
import {
  ChatInput,
  MessageBubble,
  MessageListSkeleton,
  OptimisticChatMessageItem,
  RequestBanner,
  markRead,
  setActiveConversationId,
  useBlockUser,
  useLeaveConversation,
  useMessages,
  useMyMembership,
  useRespondToRequest,
  useSendMessage,
  useUnsendMessage,
} from '@/features/chat';
import { formatChatDateSeparator } from '@/features/chat/utils/date-format';
import { useOnlineStatus } from '@/features/map/hooks';
import { useTheme } from '@/theme';

export default function ConversationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();
  const isOnline = useOnlineStatus();
  const params = useLocalSearchParams<{
    id: string;
    is_request?: string;
    other_username?: string;
  }>();
  const conversationId = params.id;

  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);

  // Active conversation tracker for realtime & polling
  useFocusEffect(
    useCallback(() => {
      setActiveConversationId(conversationId);
      if (conversationId) {
        void markRead(conversationId);
      }
      return () => {
        setActiveConversationId(null);
      };
    }, [conversationId])
  );

  const {
    data: membershipData,
    isLoading: isMembershipLoading,
    refetch: refetchMembership,
  } = useMyMembership(conversationId);

  const {
    data: messagesData,
    isLoading: isMessagesLoading,
    isError: isMessagesError,
    error: messagesError,
    refetch: refetchMessages,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useMessages(conversationId);

  const sendMutation = useSendMessage(conversationId);
  const unsendMutation = useUnsendMessage(conversationId);
  const respondMutation = useRespondToRequest();
  const leaveMutation = useLeaveConversation();
  const blockMutation = useBlockUser();

  const messages: OptimisticChatMessageItem[] = useMemo(() => {
    const raw = messagesData?.pages.flatMap(page => page) ?? [];
    return dedupeMessages(raw, 'ConversationScreen FlatList');
  }, [messagesData]);

  // Mark read when new messages arrive while screen is active
  useEffect(() => {
    if (conversationId && messages.length > 0) {
      void markRead(conversationId);
    }
  }, [conversationId, messages.length]);

  const fallbackUsername = params.other_username ?? '';
  const otherUser = membershipData?.otherMember?.profiles;
  const otherUserId = otherUser?.id;
  const otherUsername = otherUser?.username || fallbackUsername;
  const otherDisplayName = otherUser?.display_name || (otherUsername ? `@${otherUsername}` : 'Chat');
  const otherAvatarUrl = otherUser?.avatar_url;
  const isOtherVerified = otherUser?.is_verified ?? false;

  const isPendingFromRoute = params.is_request === '1' || params.is_request === 'true';
  const isPendingIncoming = membershipData
    ? membershipData.isPendingIncoming
    : isPendingFromRoute;
  const isPendingOutgoing = membershipData?.isPendingOutgoing ?? false;

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleOpenProfile = useCallback(() => {
    if (otherUserId) {
      router.push(`/user/${otherUserId}` as Href);
    }
  }, [otherUserId, router]);

  const handleLeave = useCallback(() => {
    Alert.alert(
      strings.chat.leaveChatTitle,
      strings.chat.leaveChatMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.chat.leaveChatConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveMutation.mutateAsync(conversationId);
              handleBack();
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  }, [conversationId, leaveMutation, handleBack]);

  const handleBlockToggle = useCallback(() => {
    if (!otherUserId) return;
    const username = otherUsername;
    Alert.alert(
      strings.chat.blockUserTitle.replace('{username}', username),
      strings.chat.blockUserMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.chat.blockUserConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await blockMutation.mutateAsync({
                targetUserId: otherUserId,
                block: true,
              });
              handleBack();
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  }, [otherUserId, otherUsername, blockMutation, handleBack]);

  const handleMenuPress = useCallback(() => {
    const options: {
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      { text: strings.common.cancel, style: 'cancel' },
    ];

    if (otherUserId) {
      options.push({
        text: strings.chat.viewProfile,
        onPress: handleOpenProfile,
      });
      options.push({
        text: strings.chat.blockUser.replace('{username}', otherUsername),
        style: 'destructive',
        onPress: handleBlockToggle,
      });
    }

    options.push({
      text: strings.chat.leaveChat,
      style: 'destructive',
      onPress: handleLeave,
    });

    Alert.alert(otherDisplayName, undefined, options);
  }, [
    otherDisplayName,
    otherUserId,
    otherUsername,
    handleOpenProfile,
    handleBlockToggle,
    handleLeave,
  ]);

  const handleSend = useCallback(
    async (body: string) => {
      try {
        await sendMutation.mutateAsync({ body });
      } catch (err: unknown) {
        if (err instanceof Error) {
          const msg = err.message;
          if (
            msg.includes("can't message this account") ||
            msg.includes('cannot message this account')
          ) {
            setBlockedNotice(strings.chat.blockedNotice);
          } else if (msg.includes('Wait for them to accept your request')) {
            setBlockedNotice(strings.chat.errors.waitToAccept);
          }
          Alert.alert(strings.common.error, msg);
        }
        throw err;
      }
    },
    [sendMutation]
  );

  const handleRetryMessage = useCallback(
    async (msg: OptimisticChatMessageItem) => {
      if (!msg.body) return;
      try {
        await sendMutation.mutateAsync({
          body: msg.body,
          tempId: msg.tempId ?? msg.message_id,
        });
      } catch (err: unknown) {
        const errorText =
          err instanceof Error ? err.message : strings.chat.errors.generic;
        Alert.alert(strings.common.error, errorText);
      }
    },
    [sendMutation]
  );

  const handleUnsend = useCallback(
    (messageId: string) => {
      unsendMutation.mutate({ messageId });
    },
    [unsendMutation]
  );

  const handleAcceptRequest = useCallback(async () => {
    try {
      await respondMutation.mutateAsync({
        conversationId,
        accept: true,
      });
      void refetchMembership();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [conversationId, respondMutation, refetchMembership]);

  const handleDeclineRequest = useCallback(() => {
    Alert.alert(
      strings.chat.declineRequestTitle,
      strings.chat.declineRequestMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.chat.declineConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await respondMutation.mutateAsync({
                conversationId,
                accept: false,
              });
              handleBack();
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  }, [conversationId, respondMutation, handleBack]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Date Separator calculation for inverted list
  const renderItem = useCallback(
    ({ item, index }: { item: OptimisticChatMessageItem; index: number }) => {
      const nextItem = messages[index + 1];
      const isDateBoundary =
        !nextItem ||
        new Date(item.created_at).toDateString() !==
          new Date(nextItem.created_at).toDateString();

      const separatorText = isDateBoundary
        ? formatChatDateSeparator(item.created_at)
        : null;

      const dateStr =
        new Date(item.created_at).toISOString().split('T')[0] ?? 'date';
      const sepKey = `sep-${dateStr}`;

      return (
        <View key={`msg-row-${item.message_id}`}>
          {Boolean(separatorText) && (
            <View key={sepKey} style={styles.dateSeparatorRow}>
              <View
                style={[
                  styles.dateSeparatorBadge,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm + 2,
                    paddingVertical: 2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dateSeparatorText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {separatorText}
                </Text>
              </View>
            </View>
          )}

          <MessageBubble
            message={item}
            onRetry={handleRetryMessage}
            onUnsend={handleUnsend}
          />
        </View>
      );
    },
    [messages, colors, typography, spacing, radius, handleRetryMessage, handleUnsend]
  );

  const keyExtractor = useCallback(
    (item: OptimisticChatMessageItem) => String(item.message_id),
    []
  );

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View
        key="messages-footer-loader"
        style={[styles.loadingOlder, { paddingVertical: spacing.md }]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.md]);

  const isInitialLoading = isMembershipLoading || (isMessagesLoading && messages.length === 0);

  if (isMessagesError && !membershipData) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingHorizontal: spacing.md,
              paddingBottom: spacing.sm,
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={[styles.centeredState, { padding: spacing.xl }]}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.textMuted}
            style={{ marginBottom: spacing.md }}
          />
          <Text
            style={[
              styles.stateTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.chat.chatUnavailable}
          </Text>
          <Text
            style={[
              styles.stateSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginBottom: spacing.lg,
              },
            ]}
          >
            {messagesError?.message || strings.chat.errors.notPartOfConversation}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => void refetchMessages()}
              style={[
                styles.backActionBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 2,
                  paddingHorizontal: spacing.lg,
                },
              ]}
            >
              <Text
                style={[
                  styles.backActionText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.common.retry}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleBack}
              style={[
                styles.backActionBtn,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 2,
                  paddingHorizontal: spacing.lg,
                },
              ]}
            >
              <Text
                style={[
                  styles.backActionText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.social.backButton}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpenProfile}
          accessibilityRole="button"
          accessibilityLabel={`View ${otherDisplayName}'s profile`}
          style={styles.headerProfileTarget}
        >
          {otherAvatarUrl ? (
            <Image
              source={{ uri: otherAvatarUrl }}
              style={[
                styles.headerAvatar,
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
                styles.headerAvatarPlaceholder,
                {
                  backgroundColor: colors.primaryMuted,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Ionicons name="person" size={18} color={colors.primary} />
            </View>
          )}

          <View style={styles.headerTextGroup}>
            <View style={styles.headerTitleRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.headerName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {otherDisplayName}
              </Text>
              {isOtherVerified && (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.primary}
                  style={{ marginLeft: 2 }}
                />
              )}
            </View>

            {Boolean(otherUsername) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.headerHandle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                @{otherUsername}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleMenuPress}
          accessibilityRole="button"
          accessibilityLabel="Conversation options"
          style={styles.menuButton}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Offline Notice */}
      {!isOnline && (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderBottomColor: colors.border,
              paddingVertical: spacing.xs + 2,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={14}
            color={colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.offlineText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.chat.offlineNotice}
          </Text>
        </View>
      )}

      {/* Outgoing Message Request Banner */}
      {isPendingOutgoing && (
        <View
          style={[
            styles.infoNotice,
            {
              backgroundColor: colors.surfaceSubtle,
              borderBottomColor: colors.border,
              paddingVertical: spacing.xs + 2,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={colors.primary}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.infoNoticeText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
                flex: 1,
              },
            ]}
          >
            {strings.chat.waitingForAccept.replace('{username}', otherUsername)}
          </Text>
        </View>
      )}

      {/* Messages Feed */}
      {isInitialLoading ? (
        <MessageListSkeleton />
      ) : (
        <FlatList
          inverted
          data={messages}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          contentContainerStyle={{
            paddingVertical: spacing.sm,
          }}
        />
      )}

      {/* Bottom Bar: Request Banner OR Block Notice OR Chat Input */}
      {isPendingIncoming ? (
        <RequestBanner
          username={otherUsername}
          onAccept={() => void handleAcceptRequest()}
          onDecline={() => void handleDeclineRequest()}
          isLoading={respondMutation.isPending}
        />
      ) : (
        <ChatInput
          onSend={handleSend}
          isSending={sendMutation.isPending}
          disabled={Boolean(blockedNotice)}
          disabledMessage={blockedNotice ?? undefined}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 4,
    marginRight: 6,
  },
  headerProfileTarget: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    marginRight: 8,
  },
  headerAvatarPlaceholder: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  headerTextGroup: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerName: {
    maxWidth: 180,
  },
  headerHandle: {},
  menuButton: {
    padding: 6,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  offlineText: {},
  infoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoNoticeText: {},
  dateSeparatorRow: {
    alignItems: 'center',
    marginVertical: 10,
  },
  dateSeparatorBadge: {},
  dateSeparatorText: {},
  loadingOlder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {},
  stateSubtitle: {},
  backActionBtn: {},
  backActionText: {},
});
