import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusChip } from '@/components';
import { PLACE_TYPE_LABELS, strings } from '@/config';
import { OwnerInsightsOverviewRow } from '@/features/insights';
import { useTheme } from '@/theme';
import { GetMyOwnedPlacesResult } from '../types';

export interface OwnerPlaceCardProps {
  place: GetMyOwnedPlacesResult;
  onPress: () => void;
  overview?: OwnerInsightsOverviewRow | null;
}

export function OwnerPlaceCard({ place, onPress, overview }: OwnerPlaceCardProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const typeLabel = PLACE_TYPE_LABELS[place.place_type] || place.place_type;
  const hasReviewsToReply = place.unreplied_reviews > 0;
  const hasTimings = Boolean(
    place.timings &&
      place.timings.days &&
      place.timings.days.length > 0 &&
      place.timings.open &&
      place.timings.close
  );
  const replyBadgeText = hasReviewsToReply
    ? place.unreplied_reviews === 1
      ? strings.owner.myPlaces.newReviewsToReply.replace('{count}', String(place.unreplied_reviews))
      : strings.owner.myPlaces.newReviewsToReplyPlural.replace('{count}', String(place.unreplied_reviews))
    : strings.owner.myPlaces.allReviewsReplied;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${typeLabel}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.imageWrapper,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.md,
            },
          ]}
        >
          {place.cover_url ? (
            <Image
              source={{ uri: place.cover_url }}
              style={[styles.coverImage, { borderRadius: radius.md }]}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.placeholderWrapper}>
              <Ionicons name="restaurant-outline" size={28} color={colors.textMuted} />
            </View>
          )}
        </View>

        <View style={[styles.infoColumn, { marginLeft: spacing.md }]}>
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.nameText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {place.name}
            </Text>
            <StatusChip status={place.status} />
          </View>

          <Text
            numberOfLines={1}
            style={[
              styles.typeText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {typeLabel}
          </Text>

          {/* Rating */}
          <View style={[styles.ratingRow, { marginTop: spacing.xs }]}>
            <Ionicons name="star" size={13} color={colors.primary} />
            <Text
              style={[
                styles.ratingText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xs,
                  marginLeft: 3,
                },
              ]}
            >
              {Number(place.rating_avg).toFixed(1)}
            </Text>
            <Text
              style={[
                styles.ratingCountText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginLeft: 3,
                },
              ]}
            >
              ({place.rating_count})
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: spacing.sm }]} />

      {/* Bottom Row: Unreplied reviews badge & Chevron */}
      <View style={styles.bottomRow}>
        <View
          style={[
            styles.replyBadge,
            {
              backgroundColor: hasReviewsToReply ? colors.primaryMuted : colors.surfaceSubtle,
              borderColor: hasReviewsToReply ? colors.primary : colors.border,
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm,
              paddingVertical: 3,
            },
          ]}
        >
          <Ionicons
            name={hasReviewsToReply ? 'chatbubble-ellipses' : 'checkmark-done'}
            size={13}
            color={hasReviewsToReply ? colors.primary : colors.success}
            style={{ marginRight: 4 }}
          />
          <Text
            style={[
              styles.replyBadgeText,
              {
                color: hasReviewsToReply ? colors.primary : colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {replyBadgeText}
          </Text>
        </View>

        <View style={styles.manageLinkRow}>
          <Text
            style={[
              styles.manageLinkText,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginRight: 2,
              },
            ]}
          >
            Manage
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.primary} />
        </View>
      </View>

      {/* Owner Insights Line: "This week: {views} views, {saves} saves" */}
      {overview != null && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={(e) => {
            e.stopPropagation();
            router.push(`/owner/manage/${place.id}?tab=insights` as Href);
          }}
          accessibilityRole="button"
          accessibilityLabel={strings.owner.insights.overviewThisWeek
            .replace('{views}', String(overview.views ?? 0))
            .replace('{saves}', String(overview.saves ?? 0))}
          style={[
            styles.insightsRow,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.sm,
              paddingVertical: 5,
              marginTop: spacing.xs + 2,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons
              name="analytics-outline"
              size={13}
              color={colors.primary}
              style={{ marginRight: 5 }}
            />
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.owner.insights.overviewThisWeek
                .replace('{views}', String(overview.views ?? 0))
                .replace('{saves}', String(overview.saves ?? 0))}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={12} color={colors.textMuted} />
        </TouchableOpacity>
      )}

      {!hasTimings && (
        <View
          style={{
            backgroundColor: colors.primaryMuted,
            borderColor: colors.primary,
            borderWidth: 1,
            borderRadius: radius.md,
            padding: spacing.sm,
            marginTop: spacing.sm,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text
            numberOfLines={2}
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              flex: 1,
              marginRight: spacing.sm,
            }}
          >
            {strings.owner.myPlaces.missingHoursBanner}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={(e) => {
              e.stopPropagation();
              router.push(`/owner/manage/${place.id}?tab=hours` as never);
            }}
            accessibilityRole="button"
            accessibilityLabel={strings.owner.myPlaces.addHoursButton}
            style={{
              backgroundColor: colors.primary,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.xs - 2,
            }}
          >
            <Text
              style={{
                color: colors.surface,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.owner.myPlaces.addHoursButton}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageWrapper: {
    width: 64,
    height: 64,
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  placeholderWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoColumn: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameText: {
    flex: 1,
  },
  typeText: {},
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {},
  ratingCountText: {},
  divider: {
    height: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  replyBadgeText: {},
  manageLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  manageLinkText: {},
  insightsRow: {},
});
