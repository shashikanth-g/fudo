import React, { memo } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { PLACE_TYPE_LABELS, PRICE_TIER_LABELS, strings } from '@/config';
import { FavouriteButton } from '@/features/favourites/components/favourite-button';
import { useTheme } from '@/theme';
import { PlaceItem } from '../types';
import { formatDistance } from '../utils';

export interface PlaceCardProps {
  place: PlaceItem;
  onPress: () => void;
  onHeartPress?: () => void;
  variant?: 'list' | 'compact';
  style?: StyleProp<ViewStyle>;
}

export const PlaceCard = memo(function PlaceCard({
  place,
  onPress,
  onHeartPress,
  variant = 'list',
  style,
}: PlaceCardProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const typeLabel = PLACE_TYPE_LABELS[place.place_type] || place.place_type;
  const priceLabel = place.price_tier ? PRICE_TIER_LABELS[place.price_tier] : null;
  const formattedDistance = formatDistance(place.distance_m);

  const hasRating = place.rating_count > 0;
  const ratingText = hasRating
    ? Number(place.rating_avg).toFixed(1)
    : strings.map.newBadge;

  const isCompact = variant === 'compact';
  const openStatusText =
    place.is_open !== null
      ? place.is_open
        ? strings.map.openBadge
        : strings.map.closedBadge
      : null;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${typeLabel}, ${
        hasRating ? `Rating ${ratingText}` : ratingText
      }${openStatusText ? `, ${openStatusText}` : ''}${
        formattedDistance ? `, ${formattedDistance}` : ''
      }`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: isCompact ? spacing.sm : spacing.md,
          elevation: isCompact ? 5 : 2,
        },
        style,
      ]}
    >
      {/* Cover Image or Neutral Placeholder */}
      <View
        style={[
          styles.imageContainer,
          {
            width: isCompact ? 72 : 96,
            height: isCompact ? 72 : 96,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceSubtle,
          },
        ]}
      >
        {place.cover_url ? (
          <Image
            source={{ uri: place.cover_url }}
            style={[styles.image, { borderRadius: radius.md }]}
            contentFit="cover"
            transition={200}
            accessibilityLabel={`${place.name} cover`}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="restaurant-outline" size={24} color={colors.textMuted} />
          </View>
        )}
      </View>

      {/* Place Details */}
      <View style={[styles.content, { marginLeft: spacing.md }]}>
        <View style={styles.topRow}>
          <View style={styles.nameContainer}>
            <Text
              numberOfLines={1}
              style={[
                styles.name,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: isCompact ? typography.sizes.base : typography.sizes.lg,
                },
              ]}
            >
              {place.name}
            </Text>

            {/* Verified Badge */}
            {place.is_owner_verified ? (
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: colors.primaryMuted,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.xs,
                    paddingVertical: 2,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={12}
                  color={colors.primary}
                  style={{ marginRight: 2 }}
                />
                <Text
                  style={[
                    styles.verifiedText,
                    {
                      color: colors.primary,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.map.verifiedBadge}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Heart Toggle */}
          <FavouriteButton
            placeId={place.id}
            placeName={place.name}
            variant="icon"
            onPress={onHeartPress}
          />
        </View>

        {/* Category, Price, and Open/Closed Status */}
        <View style={[styles.metaRow, { marginTop: 2 }]}>
          <Text
            numberOfLines={1}
            style={[
              styles.metaText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                flexShrink: 1,
              },
            ]}
          >
            {typeLabel}
            {priceLabel ? ` • ${priceLabel}` : ''}
          </Text>

          {/* Open now / Closed tag */}
          {place.is_open !== null && (
            <View
              style={[
                styles.openBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: place.is_open ? colors.success : colors.danger,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 2,
                  paddingVertical: 1,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              <View
                style={[
                  styles.openDot,
                  {
                    backgroundColor: place.is_open ? colors.success : colors.danger,
                    borderRadius: radius.full,
                    marginRight: 4,
                  },
                ]}
              />
              <Text
                style={[
                  styles.openBadgeText,
                  {
                    color: place.is_open ? colors.success : colors.danger,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {place.is_open ? strings.map.openBadge : strings.map.closedBadge}
              </Text>
            </View>
          )}
        </View>

        {/* Rating and Distance */}
        <View style={[styles.bottomRow, { marginTop: spacing.xs }]}>
          <View
            style={[
              styles.ratingPill,
              {
                backgroundColor: hasRating ? colors.surfaceSubtle : colors.primaryMuted,
                borderRadius: radius.sm,
                paddingHorizontal: 6,
                paddingVertical: 2,
              },
            ]}
          >
            {hasRating ? (
              <Ionicons
                name="star"
                size={12}
                color={colors.primary}
                style={{ marginRight: 4 }}
              />
            ) : null}
            <Text
              style={[
                styles.ratingText,
                {
                  color: hasRating ? colors.text : colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {ratingText}
            </Text>
            {hasRating && place.rating_count > 0 ? (
              <Text
                style={[
                  styles.ratingCountText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: 2,
                  },
                ]}
              >
                ({place.rating_count})
              </Text>
            ) : null}
          </View>

          {formattedDistance ? (
            <View style={styles.distanceWrapper}>
              <Ionicons
                name="navigate-outline"
                size={12}
                color={colors.textMuted}
                style={{ marginRight: 3 }}
              />
              <Text
                style={[
                  styles.distanceText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {formattedDistance}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  imageContainer: {
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nameContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
  },
  name: {
    flexShrink: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedText: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {},
  openBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  openDot: {
    width: 6,
    height: 6,
  },
  openBadgeText: {},
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {},
  ratingCountText: {},
  distanceWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceText: {},
});
