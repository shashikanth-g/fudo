import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PLACE_TYPE_LABELS, PRICE_TIER_LABELS, strings } from '@/config';
import { useTheme } from '@/theme';

interface PlaceCardProps {
  placeId: string | null;
  placeName: string | null;
  placeType: string | null;
  coverUrl: string | null;
  ratingAvg: number | null;
  ratingCount: number | null;
  priceTier: number | null;
  isMine?: boolean;
  onLongPress?: () => void;
}

export const PlaceCard = memo(function PlaceCard({
  placeId,
  placeName,
  placeType,
  coverUrl,
  ratingAvg,
  ratingCount,
  priceTier,
  isMine = false,
  onLongPress,
}: PlaceCardProps) {
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();

  const isAvailable = Boolean(placeId && placeName);

  if (!isAvailable) {
    return (
      <View
        style={[
          styles.unavailableContainer,
          {
            backgroundColor: isMine ? colors.chatBubbleMine : colors.surfaceSubtle,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
          },
        ]}
      >
        <Ionicons
          name="alert-circle-outline"
          size={18}
          color={isMine ? colors.chatBubbleMineText : colors.textMuted}
          style={{ marginRight: spacing.xs }}
        />
        <Text
          style={[
            styles.unavailableText,
            {
              color: isMine ? colors.chatBubbleMineText : colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.chat.placeUnavailable}
        </Text>
      </View>
    );
  }

  const handlePress = () => {
    if (placeId) {
      router.push(`/place/${placeId}`);
    }
  };

  const typeLabel =
    (placeType && PLACE_TYPE_LABELS[placeType as keyof typeof PLACE_TYPE_LABELS]) ||
    placeType ||
    'Food Place';

  const priceLabel =
    (priceTier && PRICE_TIER_LABELS[priceTier as keyof typeof PRICE_TIER_LABELS]) ||
    null;

  const hasRating = Boolean(ratingAvg && ratingAvg > 0);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`Place: ${placeName}, ${typeLabel}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.coverContainer}>
        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={[
              styles.cover,
              {
                borderTopLeftRadius: radius.md,
                borderTopRightRadius: radius.md,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.placeholder,
              {
                borderTopLeftRadius: radius.md,
                borderTopRightRadius: radius.md,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
          >
            <Ionicons name="restaurant-outline" size={32} color={colors.textMuted} />
          </View>
        )}
      </View>

      <View style={[styles.info, { padding: spacing.sm }]}>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {placeName}
        </Text>

        <View style={styles.metaRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.type,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {typeLabel}
          </Text>

          {priceLabel && (
            <Text
              style={[
                styles.bullet,
                { color: colors.textMuted, marginHorizontal: 4 },
              ]}
            >
              •
            </Text>
          )}

          {priceLabel && (
            <Text
              style={[
                styles.price,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {priceLabel}
            </Text>
          )}
        </View>

        <View style={[styles.ratingRow, { marginTop: 4 }]}>
          <Ionicons name="star" size={13} color="#FFB800" style={{ marginRight: 3 }} />
          <Text
            style={[
              styles.ratingText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {hasRating ? ratingAvg!.toFixed(1) : 'New'}
          </Text>

          {hasRating && ratingCount && ratingCount > 0 && (
            <Text
              style={[
                styles.ratingCount,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginLeft: 2,
                },
              ]}
            >
              ({ratingCount})
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 220,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 4,
  },
  coverContainer: {
    width: '100%',
    height: 110,
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {},
  name: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  type: {},
  bullet: {},
  price: {},
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {},
  ratingCount: {},
  unavailableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 4,
  },
  unavailableText: {},
});

