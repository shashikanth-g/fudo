import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useStartConversation } from '@/features/chat';
import { useFollowList } from '@/features/social/hooks';
import { FollowListItem } from '@/features/social/types';
import { dedupeById } from '@/lib/dedupe';
import { useTheme } from '@/theme';

export default function NewConversationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();
  const { user } = useSession();

  const [searchQuery, setSearchQuery] = useState('');
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);

  const {
    data,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useFollowList(user?.id, 'following');

  const startMutation = useStartConversation();

  const followingUsers = useMemo(() => {
    const raw = data?.pages.flatMap(page => page) ?? [];
    return dedupeById(raw, u => u.user_id, 'NewConversation following');
  }, [data]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return followingUsers;
    return followingUsers.filter(u => {
      const usernameMatch = u.username.toLowerCase().includes(q);
      const nameMatch = u.display_name?.toLowerCase().includes(q) ?? false;
      return usernameMatch || nameMatch;
    });
  }, [followingUsers, searchQuery]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleSelectUser = useCallback(
    async (target: FollowListItem) => {
      if (openingUserId) return;
      setOpeningUserId(target.user_id);
      try {
        const conversationId = await startMutation.mutateAsync(target.user_id);
        router.replace(`/conversation/${conversationId}` as Href);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : strings.chat.errors.generic;
        Alert.alert(strings.common.error, message);
      } finally {
        setOpeningUserId(null);
      }
    },
    [openingUserId, startMutation, router]
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: FollowListItem }) => {
      const isOpening = openingUserId === item.user_id;

      return (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => void handleSelectUser(item)}
          disabled={Boolean(openingUserId)}
          accessibilityRole="button"
          accessibilityLabel={`Message ${item.display_name || item.username}`}
          style={[
            styles.userRow,
            {
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.md,
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
            },
          ]}
        >
          <View style={styles.avatarContainer}>
            {item.avatar_url ? (
              <Image
                source={{ uri: item.avatar_url }}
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
                <Ionicons name="person" size={20} color={colors.primary} />
              </View>
            )}

            {item.is_verified && (
              <View style={styles.verifiedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.primary}
                />
              </View>
            )}
          </View>

          <View style={styles.userInfo}>
            <Text
              numberOfLines={1}
              style={[
                styles.displayName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {item.display_name || item.username}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.username,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              @{item.username}
            </Text>
          </View>

          {isOpening ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          )}
        </TouchableOpacity>
      );
    },
    [
      openingUserId,
      handleSelectUser,
      colors,
      typography,
      spacing,
      radius,
    ]
  );

  const keyExtractor = useCallback(
    (item: FollowListItem) => String(item.user_id),
    []
  );

  const renderHeader = useCallback(() => {
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => router.push('/group/new' as Href)}
        accessibilityRole="button"
        accessibilityLabel={strings.chat.newGroup}
        style={[
          styles.newGroupRow,
          {
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            backgroundColor: colors.background,
          },
        ]}
      >
        <View
          style={[
            styles.newGroupIconCircle,
            {
              backgroundColor: colors.primaryMuted,
              borderRadius: radius.full,
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 12,
            },
          ]}
        >
          <Ionicons name="people" size={22} color={colors.primary} />
        </View>

        <Text
          style={[
            styles.newGroupText,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
              flex: 1,
            },
          ]}
        >
          {strings.chat.newGroup}
        </Text>

        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
    );
  }, [router, colors, typography, spacing, radius]);

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View
        key="new-conv-footer-loader"
        style={[styles.footerLoader, { paddingVertical: spacing.md }]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.md]);

  const renderEmpty = useCallback(() => {
    if (isLoading) {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
          <ActivityIndicator size="large" color={colors.primary} />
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
            name="people-outline"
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
              textAlign: 'center',
              marginBottom: spacing.xs,
            },
          ]}
        >
          {strings.chat.emptyFollowingTitle}
        </Text>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.replace('/(tabs)/craves')}
          style={[
            styles.exploreButton,
            {
              backgroundColor: colors.primary,
              borderRadius: radius.full,
              paddingVertical: spacing.sm + 2,
              paddingHorizontal: spacing.lg,
              marginTop: spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.exploreText,
              {
                color: '#FFFFFF',
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.chat.exploreCraves}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }, [isLoading, colors, typography, spacing, radius, router]);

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

        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
              marginLeft: spacing.sm,
            },
          ]}
        >
          {strings.chat.newChatTitle}
        </Text>
      </View>

      {/* Search Input */}
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.md,
              paddingHorizontal: spacing.sm + 2,
            },
          ]}
        >
          <Ionicons
            name="search"
            size={18}
            color={colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={strings.chat.searchPlaceholder}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.searchInput,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Users List */}
      <FlatList
        data={filteredUsers}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={renderHeader}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.3}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={
          filteredUsers.length === 0 ? styles.emptyListContent : undefined
        }
      />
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
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
  },
  searchContainer: {},
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
  },
  searchInput: {
    flex: 1,
    height: '100%',
  },
  newGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  newGroupIconCircle: {},
  newGroupText: {},
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 44,
    height: 44,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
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
  userInfo: {
    flex: 1,
  },
  displayName: {},
  username: {},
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
  exploreButton: {},
  exploreText: {},
  emptyListContent: {
    flexGrow: 1,
  },
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
