import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useBlockUser, useBlockedUsers } from '@/features/chat';
import { BlockedUserItem } from '@/features/chat/types';
import { dedupeById } from '@/lib/dedupe';
import { useTheme } from '@/theme';

export default function BlockedUsersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();

  const {
    data,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useBlockedUsers();

  const unblockMutation = useBlockUser();

  const blockedUsers = useMemo(() => {
    const raw = data?.pages.flatMap(page => page) ?? [];
    return dedupeById(raw, u => u.user_id, 'BlockedUsers');
  }, [data]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
    }
  }, [router]);

  const handleUnblock = useCallback(
    (item: BlockedUserItem) => {
      const username = item.username || 'this user';
      Alert.alert(
        strings.chat.unblockUserTitle.replace('{username}', username),
        strings.chat.unblockUserMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.chat.unblockUserConfirm,
            style: 'default',
            onPress: async () => {
              try {
                await unblockMutation.mutateAsync({
                  targetUserId: item.user_id,
                  block: false,
                });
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
    [unblockMutation]
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: BlockedUserItem }) => {
      return (
        <View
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
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="person" size={20} color={colors.textMuted} />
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

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => handleUnblock(item)}
            accessibilityRole="button"
            accessibilityLabel={`Unblock @${item.username}`}
            style={[
              styles.unblockButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
              },
            ]}
          >
            <Text
              style={[
                styles.unblockText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.unblock}
            </Text>
          </TouchableOpacity>
        </View>
      );
    },
    [handleUnblock, colors, typography, spacing, radius]
  );

  const keyExtractor = useCallback(
    (item: BlockedUserItem) => String(item.user_id),
    []
  );

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View
        key="blocked-footer-loader"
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
            name="shield-checkmark-outline"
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
            },
          ]}
        >
          {strings.chat.emptyBlockedTitle}
        </Text>
      </View>
    );
  }, [isLoading, colors, typography, spacing, radius]);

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
          {strings.chat.blockedAccountsTitle}
        </Text>
      </View>

      <FlatList
        data={blockedUsers}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.3}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={
          blockedUsers.length === 0 ? styles.emptyListContent : undefined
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
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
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
  userInfo: {
    flex: 1,
  },
  displayName: {},
  username: {},
  unblockButton: {
    borderWidth: 1,
  },
  unblockText: {},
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
  emptyListContent: {
    flexGrow: 1,
  },
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

