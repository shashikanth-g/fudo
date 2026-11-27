import { useSession } from '@/features/auth';
import { useMyRestriction } from '@/features/moderation';
import { useTheme } from '@/theme';
import { Href, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import { useStoryFeed, useUserStories } from '../hooks';
import { setStoryFeedUserIds } from '../store/story-feed-store';
import { StoryFeedItem } from '../types';
import { StoryBubble } from './story-bubble';

export interface StoriesBarProps {
  isFocused?: boolean;
}

export const StoriesBar = memo(function StoriesBar({
  isFocused = true,
}: StoriesBarProps) {
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();
  const { user } = useSession();
  const userId = user?.id;
  const { checkRestrictedAction } = useMyRestriction();

  const { data: feed = [], isLoading, isError } = useStoryFeed(isFocused);
  const { data: myStories = [] } = useUserStories(userId);

  // In __DEV__ console.warn the feed rows the bar renders (user_id, is_me, story_count, has_unseen) when the Chat tab loads
  useEffect(() => {
    if (__DEV__) {
      console.warn(
        '[StoryFeed] Chat tab feed rows rendered:',
        feed.map(item => ({
          user_id: item.user_id,
          is_me: item.is_me,
          story_count: item.story_count,
          has_unseen: item.has_unseen,
        }))
      );
    }
  }, [feed]);

  // Separate current user item from others - rows with is_me = true are always kept and shown first
  const meItem = useMemo(
    () => feed.find(item => item.is_me || (userId && item.user_id === userId)),
    [feed, userId]
  );
  const otherItems = useMemo(
    () => feed.filter(item => !item.is_me && (!userId || item.user_id !== userId)),
    [feed, userId]
  );

  const myStoryCount = (meItem && meItem.story_count > 0)
    ? meItem.story_count
    : myStories.length;
  const hasMyActiveStories = myStoryCount > 0;

  const handlePressCreate = useCallback(() => {
    if (checkRestrictedAction()) return;
    router.push('/story/create' as Href);
  }, [checkRestrictedAction, router]);

  const handlePressMyStory = useCallback(() => {
    if (!hasMyActiveStories) {
      handlePressCreate();
      return;
    }
    if (!userId) return;
    const allUserIds = [userId, ...otherItems.map(item => item.user_id)];
    setStoryFeedUserIds(allUserIds);
    router.push(`/story/${userId}` as Href);
  }, [hasMyActiveStories, handlePressCreate, userId, otherItems, router]);

  const handlePressOtherUser = useCallback(
    (targetUserId: string) => {
      const otherUserIds = otherItems.map(item => item.user_id);
      setStoryFeedUserIds(otherUserIds);
      router.push(`/story/${targetUserId}` as Href);
    },
    [otherItems, router]
  );

  const renderOtherItem = useCallback(
    ({ item }: { item: StoryFeedItem }) => (
      <StoryBubble
        isMe={false}
        hasActiveStory={item.story_count > 0}
        storyCount={item.story_count}
        hasUnseen={item.has_unseen}
        avatarUrl={item.avatar_url}
        displayName={item.display_name || item.username}
        onPressStory={() => handlePressOtherUser(item.user_id)}
      />
    ),
    [handlePressOtherUser]
  );

  const keyExtractor = useCallback(
    (item: StoryFeedItem) => `story-bubble-${item.user_id}`,
    []
  );

  // On error, show nothing extra so chat list is never blocked
  if (isError) {
    return null;
  }

  // Loading skeleton state
  if (isLoading && feed.length === 0) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingVertical: spacing.sm + 2,
          },
        ]}
      >
        <View style={styles.skeletonRow}>
          {[1, 2, 3, 4, 5].map(i => (
            <View key={`story-skeleton-${i}`} style={styles.skeletonItem}>
              <View
                style={[
                  styles.skeletonCircle,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.full,
                  },
                ]}
              />
              <View
                style={[
                  styles.skeletonBar,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.sm,
                    marginTop: spacing.xs,
                  },
                ]}
              />
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingVertical: spacing.sm + 2,
        },
      ]}
    >
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={otherItems}
        renderItem={renderOtherItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: spacing.sm },
        ]}
        extraData={{
          hasMyActiveStories,
          myStoryCount,
          feed,
        }}
        ListHeaderComponent={
          <StoryBubble
            isMe={true}
            hasActiveStory={hasMyActiveStories}
            storyCount={myStoryCount}
            hasUnseen={false}
            avatarUrl={user?.user_metadata?.avatar_url ?? meItem?.avatar_url}
            displayName={user?.user_metadata?.display_name ?? meItem?.display_name}
            onPressStory={handlePressMyStory}
            onPressAdd={handlePressCreate}
          />
        }
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listContent: {
    alignItems: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
  },
  skeletonItem: {
    alignItems: 'center',
    marginHorizontal: 6,
    width: 68,
  },
  skeletonCircle: {
    width: 60,
    height: 60,
  },
  skeletonBar: {
    width: 48,
    height: 10,
  },
});
