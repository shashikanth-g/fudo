import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { usePlaceStoryStatus, useUserStories } from '../hooks';

export interface PlaceStoryPillProps {
  placeId: string;
  placeName: string;
}

export const PlaceStoryPill = memo(function PlaceStoryPill({
  placeId,
  placeName,
}: PlaceStoryPillProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const { data: status, isLoading, isError } = usePlaceStoryStatus(placeId);

  // If there is exactly 1 story, optionally fetch author's stories to get the specific label
  const shouldFetchStory = status != null && status.story_count === 1;
  const { data: userStories } = useUserStories(
    shouldFetchStory && status ? status.owner_id : ''
  );

  const handlePress = useCallback(() => {
    if (!status) return;
    router.push(`/story/${status.owner_id}?placeId=${placeId}` as Href);
  }, [router, status, placeId]);

  if (isLoading || isError || !status || status.story_count <= 0) {
    return null;
  }

  // Label when exactly 1 story
  let singleStoryLabel: string | null = null;
  if (status.story_count === 1 && userStories) {
    const singleStory = userStories.find(s => s.place_id === placeId);
    if (singleStory?.label) {
      singleStoryLabel = strings.stories.owner.labels[singleStory.label] ?? singleStory.label;
    }
  }

  const ringColor = status.has_unseen ? colors.storyRingUnseen : colors.storyRingSeen;
  const pillTitle = singleStoryLabel
    ? singleStoryLabel
    : strings.stories.owner.todayAtPlace.replace('{name}', placeName);
  const pillText = `${pillTitle} • ${status.story_count}`;
  const a11yLabel = `${pillTitle}, ${status.story_count} ${status.story_count === 1 ? 'story' : 'stories'}, ${status.has_unseen ? 'unseen' : 'viewed'}`;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={[
        styles.pill,
        {
          backgroundColor: colors.surfaceSubtle,
          borderColor: ringColor,
          borderRadius: radius.full,
          paddingHorizontal: spacing.sm + 4,
          paddingVertical: spacing.xs + 2,
        },
      ]}
    >
      {/* Indicator Ring/Dot */}
      <View
        style={[
          styles.ringDot,
          {
            borderColor: ringColor,
            backgroundColor: status.has_unseen ? colors.storyRingUnseen : 'transparent',
          },
        ]}
      />
      <Ionicons
        name="sparkles"
        size={13}
        color={ringColor}
        style={{ marginRight: spacing.xs }}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: typography.sizes.xs,
          },
        ]}
      >
        {pillText}
      </Text>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.5,
  },
  ringDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    marginRight: 6,
  },
  text: {
    letterSpacing: 0.1,
  },
});
