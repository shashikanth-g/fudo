import { strings } from '@/config';
import { useOnlineStatus } from '@/features/map/hooks';
import { useOpenProfile } from '@/features/social';
import { useTheme } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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
import {
  useDeleteNotification,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '../hooks';
import { GetNotificationsResult } from '../types';
import { NotificationItem } from './notification-item';
import { NotificationSkeleton } from './notification-skeleton';

export function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const isOnline = useOnlineStatus();
  const openProfile = useOpenProfile();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useNotifications();

  const { data: unreadCount = 0 } = useUnreadCount();
  const markReadMutation = useMarkRead();
  const markAllReadMutation = useMarkAllRead();
  const deleteNotificationMutation = useDeleteNotification();

  const [refreshing, setRefreshing] = useState(false);

  const notifications = useMemo(() => {
    return data?.pages.flatMap((page) => page) ?? [];
  }, [data]);

  const hasUnread = typeof unreadCount === 'number' && unreadCount > 0;

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/profile' as Href);
    }
  }, [router]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleMarkAllRead = useCallback(() => {
    if (!hasUnread || markAllReadMutation.isPending) return;
    markAllReadMutation.mutate();
  }, [hasUnread, markAllReadMutation]);

  const handleItemPress = useCallback(
    (item: GetNotificationsResult) => {
      // 1. Mark as read optimistically if unread
      if (!item.is_read) {
        markReadMutation.mutate(item.notification_id);
      }

      // 2. Navigate based on notification type
      switch (item.type) {
        case 'yum':
        case 'comment':
          if (item.post_id) {
            router.push(`/post/${item.post_id}` as Href);
          } else {
            Alert.alert('', strings.notifications.postUnavailable);
          }
          break;

        case 'follow':
          openProfile(item.actor_id);
          break;

        case 'review':
        case 'review_reply':
          if (item.place_id) {
            router.push(`/place/${item.place_id}` as Href);
          }
          break;

        default:
          break;
      }
    },
    [markReadMutation, router, openProfile]
  );

  const handleDeleteItem = useCallback(
    (notificationId: string) => {
      deleteNotificationMutation.mutate(notificationId);
    },
    [deleteNotificationMutation]
  );

  const renderItem = useCallback(
    ({ item }: { item: GetNotificationsResult }) => (
      <NotificationItem
        item={item}
        onPress={handleItemPress}
        onDelete={handleDeleteItem}
      />
    ),
    [handleItemPress, handleDeleteItem]
  );

  const keyExtractor = useCallback(
    (item: GetNotificationsResult) => item.notification_id,
    []
  );

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View style={[styles.footerLoader, { paddingVertical: spacing.lg }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.lg]);

  const renderEmpty = useCallback(() => {
    if (isLoading) return null;
    return (
      <View
        style={[
          styles.emptyContainer,
          {
            paddingHorizontal: spacing.xxl,
            paddingVertical: spacing.xxl * 2,
          },
        ]}
      >
        <Ionicons
          name="notifications-outline"
          size={56}
          color={colors.textMuted}
          style={{ marginBottom: spacing.md }}
        />
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
            },
          ]}
        >
          {strings.notifications.emptyTitle}
        </Text>
        <Text
          style={[
            styles.emptySubtitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              lineHeight: typography.lineHeights.sm,
              marginTop: spacing.xs,
            },
          ]}
        >
          {strings.notifications.empty}
        </Text>
      </View>
    );
  }, [isLoading, colors, spacing, typography]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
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
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel={strings.social.backButton}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
            },
          ]}
        >
          {strings.notifications.title}
        </Text>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleMarkAllRead}
          disabled={!hasUnread || markAllReadMutation.isPending}
          accessibilityRole="button"
          accessibilityLabel={strings.notifications.markAllRead}
          accessibilityState={{ disabled: !hasUnread }}
          style={styles.markAllButton}
        >
          <Text
            style={[
              styles.markAllText,
              {
                color: hasUnread ? colors.primary : colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.notifications.markAllRead}
          </Text>
        </TouchableOpacity>
      </View>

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
            {strings.notifications.offlineNotice}
          </Text>
        </View>
      )}

      {/* Body: Skeleton, Error, or FlatList */}
      {isLoading && notifications.length === 0 ? (
        <NotificationSkeleton />
      ) : isError && notifications.length === 0 ? (
        <View
          style={[
            styles.errorContainer,
            { paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl },
          ]}
        >
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.errorText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.base,
                textAlign: 'center',
              },
            ]}
          >
            {error?.message || strings.notifications.errorLoading}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => void refetch()}
            accessibilityRole="button"
            accessibilityLabel={strings.notifications.retry}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                marginTop: spacing.md,
                paddingHorizontal: spacing.xl,
                paddingVertical: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.notifications.retry}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListEmptyComponent={renderEmpty}
          ListFooterComponent={renderFooter}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void handleRefresh();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    padding: 8,
    marginRight: 4,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'left',
    marginLeft: 4,
  },
  markAllButton: {
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  markAllText: {},
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  offlineText: {},
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptySubtitle: {
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {},
  retryButton: {},
  retryText: {},
});
