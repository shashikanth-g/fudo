import React, { memo, useCallback, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/avatar';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useOpenProfile } from '@/features/social';
import { useTheme } from '@/theme';
import { FeedItemProps } from '../types';
import { useSharedSound } from '../utils/sound-store';
import { FeedActionBar } from './feed-action-bar';
import { FeedMedia } from './feed-media';

function formatDistance(meters: number | null | undefined): string | null {
  if (meters == null) return null;
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${Math.round(meters)} m`;
}

function formatPriceTier(tier: number | null | undefined): string | null {
  if (!tier) return null;
  return '₹'.repeat(Math.min(5, Math.max(1, tier)));
}

export interface CravesFeedItemComponentProps extends FeedItemProps {
  isPlaybackAllowed: boolean;
  onPlaybackStateChange?: (isPlaying: boolean) => void;
}

export const FeedItem = memo(function FeedItem({
  item,
  isActive,
  isPlaybackAllowed,
  itemHeight,
  onOpenPlace,
  onOpenPost,
  onOpenFavouriteSheet,
  onOpenCommentsSheet,
  onToggleYum,
  onToggleLike,
  onPressShare,
  onPressOptions,
  onPlaybackStateChange,
}: CravesFeedItemComponentProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();
  const currentUserId = user?.id;
  const canReport = Boolean(currentUserId) && currentUserId !== item.author_id;

  const [isCaptionExpanded, setIsCaptionExpanded] = useState(false);
  const openProfile = useOpenProfile();
  const { isMuted, toggleMute } = useSharedSound();
  const isVideo = item.media_type === 'video';

  const handleToggle = useCallback(
    (postId: string, liked: boolean) => {
      if (onToggleYum) {
        onToggleYum(postId, liked);
      } else if (onToggleLike) {
        onToggleLike(postId, liked);
      }
    },
    [onToggleYum, onToggleLike]
  );

  const handleAuthorPress = useCallback(() => {
    openProfile(item.author_id);
  }, [item.author_id, openProfile]);

  const handleToggleCaption = useCallback(() => {
    setIsCaptionExpanded(prev => !prev);
  }, []);

  const distanceStr = formatDistance(item.distance_m);
  const priceTierStr = formatPriceTier(item.place_price_tier);
  const ratingText =
    item.place_rating_count > 0
      ? `${Number(item.place_rating_avg).toFixed(1)} ★`
      : strings.craves.newRating;

  const handleDoubleTapYum = useCallback(() => {
    handleToggle(item.post_id, true);
  }, [item.post_id, handleToggle]);

  return (
    <View style={[styles.root, { height: itemHeight }]}>
      {/* Background Media: Photos Pager or Active Video */}
      <FeedMedia
        item={item}
        isActive={isActive}
        isPlaybackAllowed={isPlaybackAllowed}
        itemHeight={itemHeight}
        onOpenPost={onOpenPost}
        onDoubleTapYum={handleDoubleTapYum}
        onPlaybackStateChange={isActive ? onPlaybackStateChange : undefined}
      />

      {/* __DEV__ only ranking score pill below floating header */}
      {__DEV__ && (
        <View
          pointerEvents="none"
          style={[
            styles.devScorePill,
            {
              top: Math.max(insets.top, 12) + 56,
              left: spacing.md,
              backgroundColor: colors.scrim,
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm,
              paddingVertical: 3,
            },
          ]}
        >
          <Text
            style={{
              color: colors.mediaText,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs - 1,
            }}
          >
            {strings.craves.devScoreLabel.replace(
              '{score}',
              Number(item.feed_score ?? 0).toFixed(2)
            )}
          </Text>
        </View>
      )}

      {/* Right-Side Action Bar: Like, Comments, Save, Directions, Share */}
      <View style={[styles.actionBarContainer, { bottom: spacing.xl + 40, right: spacing.md }]}>
        <FeedActionBar
          item={item}
          onOpenFavouriteSheet={onOpenFavouriteSheet}
          onOpenCommentsSheet={onOpenCommentsSheet}
          onToggleYum={handleToggle}
          onPressShare={onPressShare}
        />
      </View>

      {/* Bottom Scrim & Metadata Overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.overlayContainer,
          {
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.lg,
          },
        ]}
      >
        {/* Video Sound Mute/Unmute Toggle Button: Bottom-left above info card */}
        {isVideo && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleMute}
            accessibilityRole="button"
            accessibilityLabel={isMuted ? strings.craves.unmute : strings.craves.mute}
            style={[
              styles.videoMuteButton,
              {
                backgroundColor: colors.mediaActionBg,
                borderRadius: radius.full,
                width: 40,
                height: 40,
                marginBottom: spacing.xs + 2,
              },
            ]}
          >
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={18}
              color={colors.mediaText}
            />
          </TouchableOpacity>
        )}

        <View
          style={[
            styles.scrimBackground,
            {
              backgroundColor: colors.scrim,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              padding: spacing.md,
            },
          ]}
        >
          {/* Author Row with Options Button */}
          <View style={styles.topCardRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleAuthorPress}
              accessibilityRole="button"
              accessibilityLabel={`Author ${item.author_display_name || item.author_username}`}
              style={[styles.authorRow, { flex: 1, marginBottom: spacing.xs }]}
            >
              <Avatar
                url={item.author_avatar_url}
                name={item.author_display_name || item.author_username}
                size="sm"
              />
              <View style={{ marginLeft: spacing.sm, flexShrink: 1 }}>
                <View style={styles.authorNameRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.authorDisplayName,
                      {
                        color: colors.mediaText,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {item.author_display_name || item.author_username}
                  </Text>
                  {item.author_is_verified && (
                    <View
                      style={[
                        styles.verifiedBadge,
                        {
                          backgroundColor: colors.primary,
                          borderRadius: radius.full,
                        },
                      ]}
                    >
                      <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.authorUsername,
                    {
                      color: colors.mediaTextMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  @{item.author_username}
                </Text>
              </View>
            </TouchableOpacity>

            {canReport && (
              <TouchableOpacity
                accessibilityLabel="More options"
                accessibilityRole="button"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={() => onPressOptions?.(item)}
                style={styles.moreOptionsButton}
              >
                <Ionicons color={colors.mediaText} name="ellipsis-horizontal" size={20} />
              </TouchableOpacity>
            )}
          </View>

          {/* Place Row */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onOpenPlace(item.place_id)}
            accessibilityRole="button"
            accessibilityLabel={`Place ${item.place_name}`}
            style={[styles.placeRow, { marginBottom: spacing.xs }]}
          >
            <Ionicons
              name="location-sharp"
              size={15}
              color={colors.primary}
              style={{ marginRight: 4 }}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.mediaText,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {item.place_name}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.mediaTextMuted}
              style={{ marginLeft: 2 }}
            />
          </TouchableOpacity>

          {/* Metadata Chips Row: Dish Name, Rating, Price, Open Status, Distance */}
          <View style={[styles.chipsRow, { gap: spacing.xs, marginBottom: spacing.xs }]}>
            {item.dish_name ? (
              <View
                style={[
                  styles.chip,
                  {
                    backgroundColor: colors.scrimSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  },
                ]}
              >
                <Ionicons
                  name="pricetag-outline"
                  size={12}
                  color={colors.primary}
                  style={{ marginRight: 3 }}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    {
                      color: colors.mediaText,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {item.dish_name}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.chip,
                {
                  backgroundColor: colors.scrimSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: colors.mediaText,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {ratingText}
              </Text>
            </View>

            {priceTierStr ? (
              <View
                style={[
                  styles.chip,
                  {
                    backgroundColor: colors.scrimSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: colors.mediaText,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {priceTierStr}
                </Text>
              </View>
            ) : null}

            {item.place_is_open !== null && (
              <View
                style={[
                  styles.chip,
                  {
                    backgroundColor: colors.scrimSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  },
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: item.place_is_open
                        ? colors.success
                        : colors.danger,
                      borderRadius: radius.full,
                      marginRight: 4,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: item.place_is_open
                        ? colors.success
                        : colors.danger,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {item.place_is_open
                    ? strings.craves.openNow
                    : strings.craves.closed}
                </Text>
              </View>
            )}

            {distanceStr ? (
              <View
                style={[
                  styles.chip,
                  {
                    backgroundColor: colors.scrimSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: colors.mediaTextMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {distanceStr}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Caption Row (2 lines, tap to expand) */}
          {item.caption ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleToggleCaption}
              accessibilityRole="button"
              accessibilityLabel={item.caption}
            >
              <Text
                numberOfLines={isCaptionExpanded ? undefined : 2}
                style={[
                  styles.captionText,
                  {
                    color: colors.mediaText,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.lineHeights.sm,
                  },
                ]}
              >
                {item.caption}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  actionBarContainer: {
    position: 'absolute',
    zIndex: 20,
  },
  overlayContainer: {
    position: 'absolute',
    left: 0,
    right: 84, // keep info card narrower than screen by action bar width + spacing
    bottom: 0,
    zIndex: 15,
  },
  videoMuteButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrimBackground: {
    backdropFilter: 'blur(8px)',
  },
  topCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moreOptionsButton: {
    padding: 6,
    marginLeft: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorDisplayName: {
    marginRight: 4,
  },
  authorUsername: {
    marginTop: 1,
  },
  verifiedBadge: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeName: {
    flexShrink: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {},
  statusDot: {
    width: 6,
    height: 6,
  },
  captionText: {
    marginTop: 2,
  },
  devScorePill: {
    position: 'absolute',
    zIndex: 5,
  },
});

