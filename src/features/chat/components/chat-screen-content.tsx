import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import { chatName, strings } from '@/config';
import { useSession } from '@/features/auth';
import { useOnlineStatus } from '@/features/map/hooks';
import { RestrictionBanner, useMyRestriction } from '@/features/moderation';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import {
  StoriesBar,
  STORY_FEED_QUERY_KEY,
  USER_STORIES_QUERY_KEY,
} from '@/features/stories';
import { dedupeById } from '@/lib/dedupe';
import { useTheme } from '@/theme';
import {
  useBlockUser,
  useConversations,
  useLeaveConversation,
  useRequestCount,
  useRespondToRequest,
} from '../hooks';
import { ConversationFilter, ConversationListItem } from '../types';
import { ConversationItem } from './conversation-item';
import { ConversationListSkeleton } from './chat-skeletons';

export function ChatScreenContent() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<ConversationFilter>('inbox');
  const [refreshing, setRefreshing] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;
  const { refetch: refetchRestriction } = useMyRestriction();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useConversations(activeTab);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      void refetch();
      void refetchRestriction();
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: STORY_FEED_QUERY_KEY(userId),
        });
        void queryClient.invalidateQueries({
          queryKey: USER_STORIES_QUERY_KEY(userId, userId),
        });
        void queryClient.refetchQueries({
          queryKey: STORY_FEED_QUERY_KEY(userId),
        });
        void queryClient.refetchQueries({
          queryKey: USER_STORIES_QUERY_KEY(userId, userId),
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'unread-count', userId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'request-count', userId],
        });
      }
      return () => {
        setIsScreenFocused(false);
      };
    }, [refetch, refetchRestriction, queryClient, userId])
  );


  const { data: requestCount = 0 } = useRequestCount();
  const leaveMutation = useLeaveConversation();
  const blockMutation = useBlockUser();
  const respondMutation = useRespondToRequest();
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);

  const conversations = useMemo(() => {
    const raw = data?.pages.flatMap(page => page) ?? [];
    return dedupeById(
      raw,
      item => item.conversation_id,
      `ConversationsList (${activeTab})`
    );
  }, [data, activeTab]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleItemPress = useCallback(
    (item: ConversationListItem) => {
      const isRequest = activeTab === 'requests';
      router.push({
        pathname: '/conversation/[id]',
        params: {
          id: item.conversation_id,
          is_request: isRequest ? '1' : '0',
          other_username: item.other_username ?? '',
        },
      } as unknown as Href);
    },
    [router, activeTab]
  );

  const handleLeave = useCallback(
    (conversationId: string) => {
      leaveMutation.mutate(conversationId);
    },
    [leaveMutation]
  );

  const handleBlock = useCallback(
    (userIdToBlock: string) => {
      blockMutation.mutate({ targetUserId: userIdToBlock, block: true });
    },
    [blockMutation]
  );

  const executeRespond = useCallback(
    async (conversationId: string, accept: boolean) => {
      if (!userId) return;
      setActionPendingId(conversationId);

      // Cancel running queries to avoid overwriting our optimistic update
      await queryClient.cancelQueries({
        queryKey: ['chat', 'conversations', userId, 'requests'],
      });
      await queryClient.cancelQueries({
        queryKey: ['chat', 'request-count', userId],
      });

      // Snapshot previous values
      const prevConversations = queryClient.getQueryData([
        'chat',
        'conversations',
        userId,
        'requests',
      ]);
      const prevRequestCount = queryClient.getQueryData<number>([
        'chat',
        'request-count',
        userId,
      ]);

      // Optimistic row removal
      queryClient.setQueryData<InfiniteData<ConversationListItem[]>>(
        ['chat', 'conversations', userId, 'requests'],
        old => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map(page =>
              page.filter(item => item.conversation_id !== conversationId)
            ),
          };
        }
      );

      // Optimistic decrement of request count
      queryClient.setQueryData<number>(
        ['chat', 'request-count', userId],
        old => Math.max(0, (old ?? 1) - 1)
      );

      try {
        await respondMutation.mutateAsync({ conversationId, accept });
      } catch (err: unknown) {
        // Roll back on error
        queryClient.setQueryData(
          ['chat', 'conversations', userId, 'requests'],
          prevConversations
        );
        queryClient.setQueryData(
          ['chat', 'request-count', userId],
          prevRequestCount
        );

        const msg =
          err instanceof Error ? err.message : strings.chat.errors.generic;
        Alert.alert(strings.common.error, msg);
      } finally {
        setActionPendingId(null);
      }
    },
    [userId, queryClient, respondMutation]
  );

  const handleAcceptRequestInList = useCallback(
    (conversationId: string) => {
      void executeRespond(conversationId, true);
    },
    [executeRespond]
  );

  const handleDeclineRequestInList = useCallback(
    (conversationId: string) => {
      Alert.alert(
        strings.chat.declineRequestTitle,
        strings.chat.declineRequestMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.chat.declineConfirm,
            style: 'destructive',
            onPress: () => {
              void executeRespond(conversationId, false);
            },
          },
        ]
      );
    },
    [executeRespond]
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: ConversationListItem }) => (
      <ConversationItem
        item={item}
        onPress={handleItemPress}
        onLeave={handleLeave}
        onBlock={handleBlock}
        isRequestTab={activeTab === 'requests'}
        onAcceptRequest={handleAcceptRequestInList}
        onDeclineRequest={handleDeclineRequestInList}
        isActionLoading={actionPendingId === item.conversation_id}
      />
    ),
    [
      handleItemPress,
      handleLeave,
      handleBlock,
      activeTab,
      handleAcceptRequestInList,
      handleDeclineRequestInList,
      actionPendingId,
    ]
  );

  const keyExtractor = useCallback(
    (item: ConversationListItem) => String(item.conversation_id),
    []
  );

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View
        key="conversations-footer-loader"
        style={[styles.footerLoader, { paddingVertical: spacing.md }]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.md]);

  const renderEmpty = useCallback(() => {
    if (isLoading) return null;

    if (activeTab === 'requests') {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
          <View
            style={[
              styles.emptyIconCircle,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Ionicons
              name="mail-unread-outline"
              size={36}
              color={colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.chat.emptyRequestsTitle}
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
              },
            ]}
          >
            {strings.chat.emptyRequestsSubtitle}
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
        <View
          style={[
            styles.emptyIconCircle,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Ionicons
            name="chatbubbles-outline"
            size={36}
            color={colors.primary}
          />
        </View>
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
              marginBottom: spacing.xs,
            },
          ]}
        >
          {strings.chat.emptyChatsTitle}
        </Text>
        <Text
          style={[
            styles.emptySubtitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
              marginBottom: spacing.lg,
            },
          ]}
        >
          {strings.chat.emptyChatsSubtitle}
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.push('/conversation/new' as Href)}
          accessibilityRole="button"
          accessibilityLabel={strings.chat.startChatButton}
          style={[
            styles.startChatButton,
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
              styles.startChatText,
              {
                color: '#FFFFFF',
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.chat.startChatButton}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }, [
    isLoading,
    activeTab,
    colors,
    typography,
    spacing,
    radius,
    router,
  ]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Safe Area Header */}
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
        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xl,
            },
          ]}
        >
          {chatName}
        </Text>

        <View style={styles.headerActions}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/group/new' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.newGroup}
            style={[
              styles.iconButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginRight: spacing.sm,
              },
            ]}
          >
            <Ionicons name="people-outline" size={20} color={colors.text} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/conversation/new' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.newChat}
            style={[
              styles.iconButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginRight: spacing.sm,
              },
            ]}
          >
            <Ionicons name="create-outline" size={20} color={colors.text} />
          </TouchableOpacity>

          <NotificationBell />
        </View>
      </View>

      {/* Restriction Banner */}
      <RestrictionBanner />

      {/* Offline Banner */}
      {!isOnline && (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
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

      {/* Segmented Control: Chats | Requests */}
      <View
        style={[
          styles.segmentedContainer,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
          },
        ]}
      >
        <View
          style={[
            styles.segmentedTrack,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
              padding: 2,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('inbox')}
            style={[
              styles.segmentTab,
              {
                backgroundColor:
                  activeTab === 'inbox' ? colors.surface : 'transparent',
                borderRadius: radius.full,
                paddingVertical: spacing.xs + 2,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color: activeTab === 'inbox' ? colors.text : colors.textMuted,
                  fontFamily:
                    activeTab === 'inbox'
                      ? typography.fontFamily.semiBold
                      : typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.chatsTab}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('requests')}
            style={[
              styles.segmentTab,
              {
                backgroundColor:
                  activeTab === 'requests' ? colors.surface : 'transparent',
                borderRadius: radius.full,
                paddingVertical: spacing.xs + 2,
              },
            ]}
          >
            <View style={styles.tabContentRow}>
              <Text
                style={[
                  styles.segmentText,
                  {
                    color:
                      activeTab === 'requests' ? colors.text : colors.textMuted,
                    fontFamily:
                      activeTab === 'requests'
                        ? typography.fontFamily.semiBold
                        : typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.chat.requestsTab}
              </Text>

              {requestCount > 0 && (
                <View
                  style={[
                    styles.requestBadge,
                    {
                      backgroundColor: colors.chatBadge,
                      borderRadius: radius.full,
                      marginLeft: spacing.xs,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.requestBadgeText,
                      {
                        color: colors.chatBadgeText,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.xs - 2,
                      },
                    ]}
                  >
                    {requestCount > 99 ? '99+' : requestCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main List */}
      {isLoading && !refreshing ? (
        <ConversationListSkeleton />
      ) : isError ? (
        <View style={[styles.errorContainer, { padding: spacing.xl }]}>
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.danger}
            style={{ marginBottom: spacing.xs }}
          />
          <Text
            style={[
              styles.errorText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginBottom: spacing.md,
              },
            ]}
          >
            {error?.message || strings.chat.errors.generic}
          </Text>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => void refetch()}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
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
        </View>
      ) : (
        <FlatList
          data={conversations}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={
            activeTab === 'inbox' ? (
              <StoriesBar isFocused={isScreenFocused} />
            ) : undefined
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={
            conversations.length === 0 ? styles.emptyListContent : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  offlineText: {},
  segmentedContainer: {},
  segmentedTrack: {
    flexDirection: 'row',
  },
  segmentTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segmentText: {},
  requestBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestBadgeText: {},
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptySubtitle: {},
  startChatButton: {},
  startChatText: {},
  emptyListContent: {
    flexGrow: 1,
  },
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {},
  retryButton: {
    borderWidth: 1,
  },
  retryText: {},
});
