import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer, SegmentedControl } from '@/components';
import { strings } from '@/config';
import { useOnlineStatus } from '@/features/map/hooks';
import { PlaceCard } from '@/features/map/components/place-card';
import { PlaceCardSkeleton } from '@/features/map/components/place-card-skeleton';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import {
  useFavouriteMap,
  useMyFavourites,
  useRemoveFavourite,
  useSaveFavourite,
} from '../hooks';
import { FavouriteListType, GetMyFavouritesResult } from '../types';
import { FavouriteSheet } from './favourite-sheet';

const SEGMENT_OPTIONS: { value: FavouriteListType; label: string }[] = [
  { value: 'want_to_visit', label: strings.favourites.wantToVisit },
  { value: 'visited', label: strings.favourites.visited },
];

export function FavouritesScreen() {
  const router = useRouter();
  const isOnline = useOnlineStatus();
  const { colors, radius, spacing, typography } = useTheme();

  const [selectedList, setSelectedList] =
    useState<FavouriteListType>('want_to_visit');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Selected place for the action sheet
  const [sheetPlace, setSheetPlace] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const { data: favouriteMap } = useFavouriteMap();
  const saveMutation = useSaveFavourite();
  const removeMutation = useRemoveFavourite();

  const {
    favourites,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useMyFavourites(selectedList);

  const refreshQuery = useRefreshHandler(refetch);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refreshQuery();
    setIsRefreshing(false);
  }, [refreshQuery]);

  const handleCardPress = useCallback(
    (placeId: string) => {
      router.push({
        pathname: '/place/[id]',
        params: { id: placeId },
      });
    },
    [router]
  );

  const handleHeartPress = useCallback((place: GetMyFavouritesResult) => {
    setSheetPlace({ id: place.id, name: place.name });
  }, []);

  const handleSheetSelect = useCallback(
    (listType: FavouriteListType) => {
      if (sheetPlace) {
        saveMutation.mutate({ placeId: sheetPlace.id, listType });
      }
    },
    [sheetPlace, saveMutation]
  );

  const handleSheetRemove = useCallback(() => {
    if (sheetPlace) {
      removeMutation.mutate(sheetPlace.id);
    }
  }, [sheetPlace, removeMutation]);

  const renderItem = useCallback(
    ({ item }: { item: GetMyFavouritesResult }) => {
      // Map GetMyFavouritesResult to PlaceItem shape accepted by PlaceCard
      const placeItem = {
        ...item,
        quality_score: 0,
      };

      return (
        <PlaceCard
          place={placeItem}
          onPress={() => handleCardPress(item.id)}
          onHeartPress={() => handleHeartPress(item)}
          style={{ marginBottom: spacing.sm }}
        />
      );
    },
    [handleCardPress, handleHeartPress, spacing.sm]
  );

  const keyExtractor = useCallback((item: GetMyFavouritesResult) => item.id, []);

  const renderEmptyComponent = () => {
    if (isLoading) {
      return (
        <View style={styles.skeletonsContainer}>
          <PlaceCardSkeleton />
          <PlaceCardSkeleton />
          <PlaceCardSkeleton />
        </View>
      );
    }

    if (isError) {
      return (
        <View style={styles.centerContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.errorTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.favourites.errorLoading}
          </Text>
          <TouchableOpacity
            onPress={() => refetch()}
            accessibilityRole="button"
            accessibilityLabel={strings.favourites.retry}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                marginTop: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: colors.surface,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.favourites.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    const emptyText =
      selectedList === 'want_to_visit'
        ? strings.favourites.emptyWantToVisit
        : strings.favourites.emptyVisited;

    return (
      <View
        style={[
          styles.emptyCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.xl,
            marginTop: spacing.lg,
          },
        ]}
      >
        <Ionicons
          name={
            selectedList === 'want_to_visit'
              ? 'bookmark-outline'
              : 'checkmark-circle-outline'
          }
          size={48}
          color={colors.textMuted}
          style={{ marginBottom: spacing.md }}
        />
        <Text
          style={[
            styles.emptyText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
              lineHeight: typography.lineHeights.sm,
            },
          ]}
        >
          {emptyText}
        </Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return <View style={{ height: spacing.xl }} />;
    return (
      <View style={[styles.footerLoader, { paddingVertical: spacing.md }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  return (
    <ScreenContainer
      scrollable={false}
      contentContainerStyle={[
        styles.container,
        {
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: 0,
        },
      ]}
    >
      {/* Offline Notice */}
      {!isOnline ? (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.sm,
              marginBottom: spacing.sm,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={16}
            color={colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.offlineText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
                flex: 1,
              },
            ]}
          >
            {strings.favourites.offlineBanner}
          </Text>
        </View>
      ) : null}

      {/* Segmented Control */}
      <View style={{ marginBottom: spacing.md }}>
        <SegmentedControl
          options={SEGMENT_OPTIONS}
          selected={selectedList}
          onChange={setSelectedList}
        />
      </View>

      {/* Favourites List */}
      <FlatList
        style={styles.flatList}
        data={favourites}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={renderEmptyComponent}
        ListFooterComponent={renderFooter}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      {/* Action Bottom Sheet */}
      <FavouriteSheet
        visible={Boolean(sheetPlace)}
        placeId={sheetPlace?.id ?? null}
        placeName={sheetPlace?.name}
        currentListType={sheetPlace ? favouriteMap?.[sheetPlace.id] : null}
        onClose={() => setSheetPlace(null)}
        onSelect={handleSheetSelect}
        onRemove={handleSheetRemove}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flatList: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  offlineText: {},
  skeletonsContainer: {
    paddingTop: 8,
  },
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  errorTitle: {
    textAlign: 'center',
  },
  retryButton: {},
  retryText: {},
  emptyCard: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {},
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
