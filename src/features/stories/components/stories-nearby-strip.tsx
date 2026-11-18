import React, { memo, useCallback } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DEFAULT_MAP_CENTER, strings } from '@/config';
import { useTheme } from '@/theme';
import { useNearbyOwnerStories } from '../hooks';
import { NearbyOwnerStoryItem } from '../types';
import { PlaceStoryBubble } from './place-story-bubble';

export interface StoriesNearbyStripProps {
  coords?: { lat: number; lng: number } | null;
  isFocused?: boolean;
}

const PlaceStoryBubbleSkeleton = memo(function PlaceStoryBubbleSkeleton() {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={[styles.skeletonBubble, { marginHorizontal: spacing.xs }]}>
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
          styles.skeletonLine,
          {
            backgroundColor: colors.surfaceSubtle,
            borderRadius: radius.sm / 2,
            marginTop: spacing.xs,
          },
        ]}
      />
    </View>
  );
});

export const StoriesNearbyStrip = memo(function StoriesNearbyStrip({
  coords,
  isFocused = true,
}: StoriesNearbyStripProps) {
  const { colors, typography, spacing } = useTheme();

  const effectiveCoords = coords ?? {
    lat: DEFAULT_MAP_CENTER.latitude,
    lng: DEFAULT_MAP_CENTER.longitude,
  };

  const { data: places = [], isLoading, isError } = useNearbyOwnerStories(
    effectiveCoords,
    isFocused
  );

  const renderItem = useCallback(
    ({ item }: { item: NearbyOwnerStoryItem }) => <PlaceStoryBubble item={item} />,
    []
  );

  const keyExtractor = useCallback((item: NearbyOwnerStoryItem) => item.place_id, []);

  // An error never blocks the list; empty list hides the strip
  if (isError) {
    return null;
  }

  if (!isLoading && places.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
          paddingVertical: spacing.sm,
          marginBottom: spacing.sm,
        },
      ]}
    >
      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.base,
            paddingHorizontal: spacing.md,
            marginBottom: spacing.sm,
          },
        ]}
      >
        {strings.stories.owner.todayNearYou}
      </Text>

      {isLoading && places.length === 0 ? (
        <View style={[styles.skeletonRow, { paddingHorizontal: spacing.sm }]}>
          <PlaceStoryBubbleSkeleton />
          <PlaceStoryBubbleSkeleton />
          <PlaceStoryBubbleSkeleton />
          <PlaceStoryBubbleSkeleton />
        </View>
      ) : (
        <FlatList
          horizontal
          data={places}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.listContent, { paddingHorizontal: spacing.sm }]}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  title: {
    letterSpacing: -0.2,
  },
  listContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonBubble: {
    width: 78,
    alignItems: 'center',
  },
  skeletonCircle: {
    width: 64,
    height: 64,
  },
  skeletonLine: {
    width: 54,
    height: 10,
  },
});
