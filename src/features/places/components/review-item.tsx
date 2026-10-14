import React, { memo, useMemo, useState } from 'react';
import { ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { PhotoThumbnail, PhotoViewer } from '@/features/reviews';
import { useTheme } from '@/theme';
import { GetPlaceReviewsResult } from '@/types/database';
import { RatingStars } from './rating-stars';

export interface ReviewItemProps {
  review: GetPlaceReviewsResult;
  isMyReview?: boolean;
  style?: StyleProp<ViewStyle>;
}

function formatReviewDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const ReviewItem = memo(function ReviewItem({
  review,
  isMyReview,
  style,
}: ReviewItemProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const formattedDate = useMemo(() => formatReviewDate(review.created_at), [review.created_at]);
  const formattedReplyDate = useMemo(
    () => (review.reply_at ? formatReviewDate(review.reply_at) : null),
    [review.reply_at]
  );

  const displayName = review.display_name?.trim() || review.username;
  const initials = getInitials(displayName);

  const hasSubScores =
    review.taste !== null || review.value !== null || review.hygiene !== null;

  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
        style,
      ]}
    >
      {/* Reviewer Header Row */}
      <View style={styles.headerRow}>
        {/* Avatar or Initials */}
        <View
          style={[
            styles.avatarContainer,
            {
              borderRadius: radius.full,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
            },
          ]}
        >
          {review.avatar_url ? (
            <Image
              source={{ uri: review.avatar_url }}
              style={[styles.avatarImage, { borderRadius: radius.full }]}
              contentFit="cover"
              transition={200}
              accessibilityLabel={`${displayName} avatar`}
            />
          ) : (
            <Text
              style={[
                styles.initialsText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {initials}
            </Text>
          )}
        </View>

        {/* User Info */}
        <View style={[styles.userInfo, { marginLeft: spacing.sm }]}>
          <View style={styles.nameRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.displayName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {displayName}
            </Text>
            {review.is_reviewer_verified ? (
              <Ionicons
                name="checkmark-circle"
                size={14}
                color={colors.primary}
                style={{ marginLeft: spacing.xs }}
                accessibilityLabel={strings.place.verifiedBadge}
              />
            ) : null}
            {isMyReview ? (
              <View
                style={[
                  styles.myReviewBadge,
                  {
                    backgroundColor: colors.primaryMuted,
                    borderRadius: radius.sm,
                    paddingHorizontal: spacing.xs,
                    paddingVertical: 1,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.primary,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: 10,
                  }}
                >
                  {strings.reviews.yourReviewBadge}
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            numberOfLines={1}
            style={[
              styles.username,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            @{review.username}
          </Text>
        </View>

        {/* Date */}
        {formattedDate ? (
          <Text
            style={[
              styles.dateText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {formattedDate}
          </Text>
        ) : null}
      </View>

      {/* Star Rating Row */}
      <View style={[styles.ratingRow, { marginTop: spacing.sm }]}>
        <RatingStars rating={review.rating} size={14} />
      </View>

      {/* Review Body */}
      {review.body ? (
        <Text
          style={[
            styles.bodyText,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              lineHeight: typography.lineHeights.sm,
              marginTop: spacing.sm,
            },
          ]}
        >
          {review.body}
        </Text>
      ) : null}

      {/* Optional Taste, Value, Hygiene Sub-scores */}
      {hasSubScores ? (
        <View style={[styles.subScoresRow, { marginTop: spacing.sm, gap: spacing.xs }]}>
          {review.taste !== null ? (
            <View
              style={[
                styles.subScoreBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.subScoreText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.place.tasteLabel}:{' '}
                <Text
                  style={{
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                  }}
                >
                  {review.taste}/5
                </Text>
              </Text>
            </View>
          ) : null}

          {review.value !== null ? (
            <View
              style={[
                styles.subScoreBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.subScoreText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.place.valueLabel}:{' '}
                <Text
                  style={{
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                  }}
                >
                  {review.value}/5
                </Text>
              </Text>
            </View>
          ) : null}

          {review.hygiene !== null ? (
            <View
              style={[
                styles.subScoreBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.subScoreText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.place.hygieneLabel}:{' '}
                <Text
                  style={{
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                  }}
                >
                  {review.hygiene}/5
                </Text>
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Review Photos Row */}
      {review.media_urls && review.media_urls.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.photosRow,
            { marginTop: spacing.sm, gap: spacing.xs },
          ]}
        >
          {review.media_urls.map((photoUrl, photoIdx) => (
            <PhotoThumbnail
              key={`${photoUrl}-${photoIdx}`}
              uri={photoUrl}
              size={64}
              onPress={() => {
                setViewerIndex(photoIdx);
                setViewerVisible(true);
              }}
              accessibilityLabel={strings.reviews.reviewPhotoLabel.replace(
                '{index}',
                String(photoIdx + 1)
              )}
            />
          ))}
        </ScrollView>
      ) : null}

      {/* Owner Reply */}
      {review.reply_body ? (
        <View
          style={[
            styles.ownerReplyContainer,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderLeftColor: colors.primary,
              borderRadius: radius.md,
              marginTop: spacing.md,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.ownerReplyHeader}>
            <View style={styles.ownerBadgeRow}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={14}
                color={colors.primary}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.ownerReplyLabel,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.place.ownerReply}
              </Text>
            </View>
            {formattedReplyDate ? (
              <Text
                style={[
                  styles.replyDateText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {formattedReplyDate}
              </Text>
            ) : null}
          </View>
          <Text
            style={[
              styles.replyBodyText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginTop: spacing.xs,
              },
            ]}
          >
            {review.reply_body}
          </Text>
        </View>
      ) : null}

      {/* Full-Screen Photo Viewer */}
      {review.media_urls && review.media_urls.length > 0 ? (
        <PhotoViewer
          visible={viewerVisible}
          photos={review.media_urls}
          initialIndex={viewerIndex}
          onClose={() => setViewerVisible(false)}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  initialsText: {},
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  displayName: {},
  myReviewBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: {},
  dateText: {
    alignSelf: 'flex-start',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bodyText: {},
  subScoresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  subScoreBadge: {
    borderWidth: 1,
  },
  subScoreText: {},
  photosRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ownerReplyContainer: {
    borderLeftWidth: 3,
    borderWidth: 1,
  },
  ownerReplyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ownerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ownerReplyLabel: {},
  replyDateText: {},
  replyBodyText: {},
});
