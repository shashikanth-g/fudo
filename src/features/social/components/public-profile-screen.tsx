import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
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
import { useBlockUser } from '@/features/chat';
import { useOnlineStatus } from '@/features/map/hooks';
import { PostGridItem } from '@/features/posts/components/post-grid-item';
import { ReportSheet } from '@/features/reports';
import { useTheme } from '@/theme';
import { usePublicProfile, useUserPosts } from '../hooks';
import { UserPostItem } from '../types';
import { ProfileHeader } from './profile-header';
import { PublicProfileSkeleton } from './social-skeletons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CELL_SIZE = Math.floor(SCREEN_WIDTH / 3);

export interface PublicProfileScreenProps {
  userId: string;
}

export const PublicProfileScreen = memo(function PublicProfileScreen({
  userId,
}: PublicProfileScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const isOnline = useOnlineStatus();

  const [refreshing, setRefreshing] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const {
    data: profile,
    isLoading: isProfileLoading,
    isError: isProfileError,
    error: profileError,
    refetch: refetchProfile,
  } = usePublicProfile(userId);

  const {
    data: postsData,
    isLoading: isPostsLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch: refetchPosts,
  } = useUserPosts(userId);

  const posts = postsData?.pages.flatMap(page => page) ?? [];

  const blockMutation = useBlockUser();

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as Href);
    }
  }, [router]);

  const handleMenuPress = useCallback(() => {
    if (!profile) return;
    const username = profile.username;
    Alert.alert(
      profile.display_name || username,
      undefined,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reports.reportProfile.replace('{username}', username),
          onPress: () => {
            setIsReportOpen(true);
          },
        },
        {
          text: strings.chat.blockUser.replace('{username}', username),
          style: 'destructive',
          onPress: () => {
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
                        targetUserId: profile.id,
                        block: true,
                      });
                      handleBack();
                    } catch (err: unknown) {
                      const msg =
                        err instanceof Error
                          ? err.message
                          : strings.chat.errors.generic;
                      Alert.alert(strings.common.error, msg);
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  }, [profile, blockMutation, handleBack]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchProfile(), refetchPosts()]);
    setRefreshing(false);
  }, [refetchProfile, refetchPosts]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handlePostPress = useCallback(
    (item: UserPostItem) => {
      router.push(`/post/${item.post_id}` as Href);
    },
    [router]
  );

  const handlePressFollowers = useCallback(() => {
    if (!profile) return;
    router.push(`/user/${profile.id}/followers` as Href);
  }, [profile, router]);

  const handlePressFollowing = useCallback(() => {
    if (!profile) return;
    router.push(`/user/${profile.id}/following` as Href);
  }, [profile, router]);

  // Loading skeleton
  if (isProfileLoading && !refreshing) {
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
        <PublicProfileSkeleton />
      </View>
    );
  }

  // Not found state (null profile returned from DB)
  if (!isProfileLoading && profile === null) {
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
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginBottom: spacing.lg,
              },
            ]}
          >
            <Ionicons name="person-outline" size={40} color={colors.textMuted} />
          </View>
          <Text
            style={[
              styles.stateTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {strings.social.profileNotAvailableTitle}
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
            {strings.social.profileNotAvailableMessage}
          </Text>
          <Button
            title={strings.social.backButton}
            onPress={handleBack}
            variant="outline"
          />
        </View>
      </View>
    );
  }

  // Error state
  if (isProfileError && !profile) {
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
            {profileError?.message || strings.social.errors.generic}
          </Text>
          <Button
            title={strings.common.retry}
            onPress={() => void refetchProfile()}
            variant="primary"
          />
        </View>
      </View>
    );
  }

  // Render post empty state
  const renderEmpty = () => {
    if (isPostsLoading) {
      return (
        <View style={{ paddingVertical: spacing.xxl, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      );
    }
    return (
      <View style={[styles.emptyContainer, { paddingVertical: spacing.xxl }]}>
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
          <Ionicons name="images-outline" size={32} color={colors.textMuted} />
        </View>
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.social.noPostsTitle}
        </Text>
        <Text
          style={[
            styles.emptyMessage,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: spacing.xs,
            },
          ]}
        >
          {strings.social.noPostsMessage}
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return <View style={{ height: 40 }} />;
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
        <Text
          style={[
            styles.navTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
          numberOfLines={1}
        >
          {profile?.display_name || profile?.username || ''}
        </Text>
        {profile && !profile.is_me ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleMenuPress}
            accessibilityRole="button"
            accessibilityLabel="Profile options"
            style={styles.backButton}
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.navPlaceholder} />
        )}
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

      {/* Main Single FlatList with numColumns 3 */}
      <FlatList
        data={posts}
        keyExtractor={item => item.post_id}
        numColumns={3}
        renderItem={({ item }) => (
          <PostGridItem
            post={item}
            onPress={() => handlePostPress(item)}
            size={CELL_SIZE}
          />
        )}
        ListHeaderComponent={
          profile ? (
            <ProfileHeader
              profile={profile}
              onPressFollowers={handlePressFollowers}
              onPressFollowing={handlePressFollowing}
            />
          ) : undefined
        }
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

      {/* Report Profile Sheet */}
      {profile && (
        <ReportSheet
          visible={isReportOpen}
          target={{
            targetType: 'profile',
            targetId: profile.id,
            authorId: profile.id,
            authorUsername: profile.username,
          }}
          onClose={() => setIsReportOpen(false)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    height: 48,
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
  navTitle: {
    letterSpacing: 0.2,
    maxWidth: '70%',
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  stateMessage: {
    textAlign: 'center',
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    letterSpacing: 0.2,
  },
  emptyMessage: {
    textAlign: 'center',
    lineHeight: 20,
    letterSpacing: 0.2,
  },
});
