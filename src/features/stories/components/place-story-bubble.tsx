import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { NearbyOwnerStoryItem } from '../types';
import { StoryLabelChip } from './story-label-chip';

const BUBBLE_SIZE = 64;
const RING_THICKNESS = 2.5;

export interface PlaceStoryBubbleProps {
  item: NearbyOwnerStoryItem;
}

export const PlaceStoryBubble = memo(function PlaceStoryBubble({
  item,
}: PlaceStoryBubbleProps) {
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();

  const handlePress = useCallback(() => {
    router.push(`/story/${item.owner_id}?placeId=${item.place_id}` as Href);
  }, [router, item.owner_id, item.place_id]);

  const ringColor = item.has_unseen ? colors.storyRingUnseen : colors.storyRingSeen;
  const labelText = item.latest_label
    ? strings.stories.owner.labels[item.latest_label] ?? item.latest_label
    : '';
  const statusText = item.has_unseen ? 'new' : 'viewed';
  const a11yLabel = labelText
    ? `${item.place_name}, ${labelText}, ${statusText}`
    : `${item.place_name}, ${statusText}`;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={[styles.container, { width: 78, marginHorizontal: spacing.xs }]}
    >
      {/* Outer Ring */}
      <View
        style={[
          styles.ring,
          {
            width: BUBBLE_SIZE,
            height: BUBBLE_SIZE,
            borderRadius: radius.full,
            borderColor: ringColor,
            borderWidth: RING_THICKNESS,
          },
        ]}
      >
        <View
          style={[
            styles.avatarInner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
            },
          ]}
        >
          {item.place_cover_url ? (
            <Image
              source={{ uri: item.place_cover_url }}
              style={styles.image}
              contentFit="cover"
              transition={150}
            />
          ) : (
            <View style={styles.fallback}>
              <Ionicons name="restaurant-outline" size={24} color={colors.textMuted} />
            </View>
          )}
        </View>
      </View>

      {/* Place Name */}
      <Text
        numberOfLines={1}
        style={[
          styles.placeName,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: typography.sizes.xs,
            marginTop: spacing.xs,
          },
        ]}
      >
        {item.place_name}
      </Text>

      {/* Tiny Label Chip */}
      {item.latest_label ? (
        <View style={styles.chipWrapper}>
          <StoryLabelChip label={item.latest_label} size="sm" />
        </View>
      ) : null}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  ring: {
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeName: {
    textAlign: 'center',
    width: '100%',
  },
  chipWrapper: {
    marginTop: 2,
    alignItems: 'center',
  },
});
