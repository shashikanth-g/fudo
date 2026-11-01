import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { usePlaceDetails } from '@/features/places/hooks/use-place-details';
import { useMyReview } from '@/features/reviews/hooks/use-my-review';
import { ReviewForm } from '@/features/reviews/components/review-form';

export default function ReviewModalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();

  const placeId = id ?? '';
  const { data: place, isLoading: isPlaceLoading } = usePlaceDetails(placeId);
  const { data: myReview, isLoading: isReviewLoading } = useMyReview(placeId);

  if (isPlaceLoading || isReviewLoading) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (place?.is_mine) {
    return (
      <View
        style={[
          styles.centerContainer,
          { backgroundColor: colors.background, padding: spacing.lg },
        ]}
      >
        <Text
          style={{
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.xl,
            textAlign: 'center',
            marginBottom: spacing.sm,
          }}
        >
          {place.name}
        </Text>
        <Text
          style={{
            color: colors.textMuted,
            fontFamily: typography.fontFamily.regular,
            fontSize: typography.sizes.sm,
            textAlign: 'center',
            marginBottom: spacing.lg,
          }}
        >
          {strings.reviews.placeOwnerNotice}
        </Text>
        <Button
          title={strings.common.close}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(`/place/${placeId}` as Href))}
          variant="secondary"
        />
      </View>
    );
  }

  return (
    <ReviewForm
      placeId={placeId}
      placeName={place?.name ?? ''}
      initialReview={myReview}
      onClose={() => (router.canGoBack() ? router.back() : router.replace(`/place/${placeId}` as Href))}
    />
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
