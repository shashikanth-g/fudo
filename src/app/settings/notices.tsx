import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import {
  AppealSheet,
  MyNoticeItem,
  NoticeItem,
  useMarkNoticesRead,
  useMyNotices,
  useUnreadNoticeCount,
} from '@/features/moderation';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';

export default function AccountNoticesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, spacing, typography } = useTheme();

  const {
    notices,
    isLoading,
    isRefetching,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useMyNotices();

  const { data: unreadCount, refetch: refetchUnreadCount } = useUnreadNoticeCount();
  const markReadMutation = useMarkNoticesRead();

  const [selectedNoticeForAppeal, setSelectedNoticeForAppeal] = useState<MyNoticeItem | null>(null);
  const [showAppealSheet, setShowAppealSheet] = useState(false);

  const handleRefresh = useRefreshHandler(async () => {
    await Promise.all([refetch(), refetchUnreadCount()]);
  });

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as Href);
    }
  }, [router]);

  const handleNoticePress = useCallback(
    (notice: MyNoticeItem) => {
      if (!notice.is_read) {
        markReadMutation.mutate({ ids: [notice.notice_id] });
      }
    },
    [markReadMutation]
  );

  const handleOpenAppeal = useCallback((notice: MyNoticeItem) => {
    setSelectedNoticeForAppeal(notice);
    setShowAppealSheet(true);
  }, []);

  const handleMarkAllRead = useCallback(() => {
    markReadMutation.mutate({ ids: null });
  }, [markReadMutation]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const hasUnread = (unreadCount ?? 0) > 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel={strings.common?.close ?? 'Back'}
          style={[styles.headerButton, { padding: spacing.xs }]}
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
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.moderation.notices.screenTitle}
        </Text>

        {hasUnread ? (
          <TouchableOpacity
            onPress={handleMarkAllRead}
            disabled={markReadMutation.isPending}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.moderation.notices.markAllRead}
            style={{ padding: spacing.xs }}
          >
            <Text
              style={{
                color: colors.primary,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.moderation.notices.markAllRead}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : isError ? (
        <View style={styles.centerBox}>
          <Ionicons color={colors.danger} name="alert-circle-outline" size={48} />
          <Text
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
              lineHeight: typography.lineHeights.base,
              marginTop: spacing.sm,
            }}
          >
            {strings.moderation.errors.generic}
          </Text>
          <Button
            onPress={() => refetch()}
            style={{ marginTop: spacing.md }}
            title={strings.common?.retry ?? 'Retry'}
            variant="secondary"
          />
        </View>
      ) : (
        <FlatList
          data={notices}
          keyExtractor={item => item.notice_id}
          renderItem={({ item }) => (
            <NoticeItem
              notice={item}
              onPress={handleNoticePress}
              onAppeal={handleOpenAppeal}
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingHorizontal: spacing.md,
              paddingTop: spacing.md,
              paddingBottom: insets.bottom + spacing.xl,
            },
          ]}
          refreshControl={
            <RefreshControl
              onRefresh={handleRefresh}
              refreshing={isRefetching}
              tintColor={colors.primary}
            />
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons
                color={colors.textMuted}
                name="shield-checkmark-outline"
                size={48}
              />
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                  marginTop: spacing.sm,
                  textAlign: 'center',
                }}
              >
                {strings.moderation.notices.emptyList}
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator color={colors.primary} size="small" />
              </View>
            ) : undefined
          }
        />
      )}

      {/* Appeal Sheet */}
      <AppealSheet
        visible={showAppealSheet}
        noticeId={selectedNoticeForAppeal?.notice_id ?? null}
        noticeTitle={selectedNoticeForAppeal?.title}
        onClose={() => setShowAppealSheet(false)}
        onSuccess={() => refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  listContent: {
    flexGrow: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
});
