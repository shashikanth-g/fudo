import React, { memo, useCallback, useState } from 'react';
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
import { Button } from '@/components/button';
import { strings } from '@/config';
import { useOnlineStatus } from '@/features/map/hooks';
import { useTheme } from '@/theme';
import { useFollowList, usePublicProfile } from '../hooks';
import { FollowListItem, FollowListKind } from '../types';
import { FollowListItemComponent } from './follow-list-item';
import { FollowListSkeleton } from './social-skeletons';

export interface FollowListScreenProps {
  userId: string;
  kind: FollowListKind;
}

export const FollowListScreen = memo(function FollowListScreen({
  userId,
  kind,
}: FollowListScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const isOnline = useOnlineStatus();

  const [refreshing, setRefreshing] = useState(false);

  const isFollowers = kind === 'followers';
  const screenTitle = isFollowers
    ? strings.social.followers
    : strings.social.followingTitle;

  const { data: profile } = usePublicProfile(userId);

  const {
    data: listData,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useFollowList(userId, kind);

  const users = listData?.pages.flatMap(page => page) ?? [];

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as Href);
    }
  }, [router]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const usernameSubtitle = profile?.username ? `@${profile.username}` : '';

  // Loading skeleton
  if (isLoading && !refreshing) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={[styles.navBar, { paddingHorizontal: spacing.md }]}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={strings.social.backButton}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.navTitleContainer}>
            <Text
              style={[
                styles.navTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {screenTitle}
            </Text>
            {Boolean(usernameSubtitle) && (
              <Text
                style={[
                  styles.navSubtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {usernameSubtitle}
              </Text>
            )}
          </View>
          <View style={styles.navPlaceholder} />
        </View>
        <FollowListSkeleton />
      </View>
    );
  }

  // Error state
  if (isError && users.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={[styles.navBar, { paddingHorizontal: spacing.md }]}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={strings.social.backButton}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={[styles.centerState, { paddingHorizontal: spacing.xl }]}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.danger} />
          <Text
            style={[
              styles.stateTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                marginTop: spacing.md,
              },
            ]}
          >
            {strings.common.error}
          </Text>
          <Text
            style={[
              styles.stateMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginTop: spacing.xs,
                marginBottom: spacing.xl,
              },
            ]}
          >
            {error?.message || strings.social.errors.generic}
          </Text>
          <Button
            title={strings.common.retry}
            onPress={() => void refetch()}
            variant="primary"
          />
        </View>
      </View>
    );
  }

  const renderEmpty = () => {
    return (
      <View style={[styles.centerState, { paddingTop: spacing.xxl * 2, paddingHorizontal: spacing.xl }]}>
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
            name={isFollowers ? 'people-outline' : 'person-add-outline'}
            size={32}
            color={colors.textMuted}
          />
        </View>
        <Text
          style={[
            styles.stateTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {isFollowers ? strings.social.noFollowersTitle : strings.social.noFollowingTitle}
        </Text>
        <Text
          style={[
            styles.stateMessage,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: spacing.xs,
            },
          ]}
        >
          {isFollowers ? strings.social.noFollowersMessage : strings.social.noFollowingMessage}
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return <View style={{ height: 32 }} />;
    return (
      <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Top Navigation Bar */}
      <View style={[styles.navBar, { paddingHorizontal: spacing.md }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel={strings.social.backButton}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.navTitleContainer}>
          <Text
            style={[
              styles.navTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {screenTitle}
          </Text>
          {Boolean(usernameSubtitle) && (
            <Text
              style={[
                styles.navSubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {usernameSubtitle}
            </Text>
          )}
        </View>
        <View style={styles.navPlaceholder} />
      </View>

      {/* Offline banner */}
      {!isOnline && (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              marginHorizontal: spacing.md,
              marginBottom: spacing.xs,
              paddingVertical: spacing.xs,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.sm,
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
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.social.offlineNotice}
          </Text>
        </View>
      )}

      {/* Follow list */}
      <FlatList
        data={users}
        keyExtractor={(item, index) => `${item.user_id}-${index}`}
        renderItem={({ item }: { item: FollowListItem }) => (
          <FollowListItemComponent item={item} />
        )}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    letterSpacing: 0.2,
  },
  navSubtitle: {
    letterSpacing: 0.2,
    marginTop: 1,
  },
  navPlaceholder: {
    width: 40,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  offlineText: {
    letterSpacing: 0.2,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  stateMessage: {
    letterSpacing: 0.2,
    textAlign: 'center',
    lineHeight: 20,
  },
});

