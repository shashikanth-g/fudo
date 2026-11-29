import React, { memo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { CommentsButton, YumButton } from '@/features/engagement';
import { useFavouriteMap } from '@/features/favourites';
import { useTrackPlaceEvent } from '@/features/insights';
import { useShare } from '@/features/share';
import { useTheme } from '@/theme';
import { CravesFeedItem } from '../types';
import { openPlaceDirections } from '../utils/navigation';

export interface FeedActionBarProps {
  item: CravesFeedItem;
  onOpenFavouriteSheet: (placeId: string, placeName: string) => void;
  onOpenCommentsSheet: (postId: string, commentCount: number) => void;
  onToggleYum: (postId: string, liked: boolean) => void;
  /** @deprecated use onToggleYum */
  onToggleLike?: (postId: string, liked: boolean) => void;
  onPressShare?: (item: CravesFeedItem) => void;
}

export const FeedActionBar = memo(function FeedActionBar({
  item,
  onOpenFavouriteSheet,
  onOpenCommentsSheet,
  onToggleYum,
  onToggleLike,
  onPressShare,
}: FeedActionBarProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { data: favouriteMap } = useFavouriteMap();
  const { sharePost } = useShare();
  const { track } = useTrackPlaceEvent();

  const handleToggle = onToggleYum ?? onToggleLike;

  const isSaved = Boolean(favouriteMap?.[item.place_id]);

  const handleSave = useCallback(() => {
    onOpenFavouriteSheet(item.place_id, item.place_name);
  }, [item.place_id, item.place_name, onOpenFavouriteSheet]);

  const handleNavigate = useCallback(() => {
    if (item.place_id) {
      track(item.place_id, 'directions');
    }
    void openPlaceDirections(item.place_lat, item.place_lng);
  }, [item.place_id, item.place_lat, item.place_lng, track]);

  const handleShare = useCallback(() => {
    if (onPressShare) {
      onPressShare(item);
    } else {
      void sharePost({
        id: item.post_id,
        dishName: item.dish_name,
        placeName: item.place_name,
        placeId: item.place_id,
      });
    }
  }, [item, onPressShare, sharePost]);

  return (
    <View style={[styles.container, { gap: spacing.md }]}>
      {/* 1. Yum Button */}
      <YumButton
        postId={item.post_id}
        liked={item.liked_by_me}
        likeCount={item.like_count}
        onPress={() => handleToggle?.(item.post_id, !item.liked_by_me)}
        layout="vertical"
      />

      {/* 2. Comments Button */}
      <CommentsButton
        commentCount={item.comment_count}
        onPress={() => onOpenCommentsSheet(item.post_id, item.comment_count)}
        layout="vertical"
      />

      {/* 3. Save Bookmark Button (Changed from heart to bookmark) */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={handleSave}
        accessibilityRole="button"
        accessibilityLabel={
          isSaved ? strings.craves.savedAction : strings.craves.saveAction
        }
        style={styles.actionButtonWrapper}
      >
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.mediaActionBg,
              borderRadius: radius.full,
              width: 44,
              height: 44,
            },
          ]}
        >
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={24}
            color={isSaved ? colors.primary : colors.mediaText}
          />
        </View>
        <Text
          style={[
            styles.actionLabel,
            {
              color: colors.mediaText,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginTop: 4,
            },
          ]}
        >
          {isSaved ? strings.craves.savedAction : strings.craves.saveAction}
        </Text>
      </TouchableOpacity>

      {/* 4. Navigate Directions Button */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={handleNavigate}
        accessibilityRole="button"
        accessibilityLabel={strings.craves.directionsAction}
        style={styles.actionButtonWrapper}
      >
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.mediaActionBg,
              borderRadius: radius.full,
              width: 44,
              height: 44,
            },
          ]}
        >
          <Ionicons
            name="navigate-outline"
            size={24}
            color={colors.mediaText}
          />
        </View>
        <Text
          style={[
            styles.actionLabel,
            {
              color: colors.mediaText,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginTop: 4,
            },
          ]}
        >
          {strings.craves.directionsAction}
        </Text>
      </TouchableOpacity>

      {/* 5. Share Button */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={handleShare}
        accessibilityRole="button"
        accessibilityLabel={strings.craves.shareAction}
        style={styles.actionButtonWrapper}
      >
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.mediaActionBg,
              borderRadius: radius.full,
              width: 44,
              height: 44,
            },
          ]}
        >
          <Ionicons name="share-outline" size={24} color={colors.mediaText} />
        </View>
        <Text
          style={[
            styles.actionLabel,
            {
              color: colors.mediaText,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginTop: 4,
            },
          ]}
        >
          {strings.craves.shareAction}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});
