import React, { memo, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { strings } from '@/config';
import { OwnerInsightsOverviewRow, useOwnerInsightsOverview } from '@/features/insights';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { GetMyOwnedPlacesResult } from '@/types/database';
import { useMyOwnedPlaces } from '../hooks';
import { OwnerHeader } from './owner-header';
import { OwnerPlaceCard } from './owner-place-card';

export const OwnerPlacesScreen = memo(function OwnerPlacesScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const {
    data: places = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useMyOwnedPlaces();

  const {
    places: insightsPlaces = [],
    refetch: refetchInsights,
  } = useOwnerInsightsOverview(7);

  const insightsMap = useMemo(() => {
    const map = new Map<string, OwnerInsightsOverviewRow>();
    for (const p of insightsPlaces) {
      map.set(p.place_id, p);
    }
    return map;
  }, [insightsPlaces]);

  const handleRefresh = useRefreshHandler(async () => {
    await Promise.all([refetch(), refetchInsights()]);
  });

  const handlePlacePress = (place: GetMyOwnedPlacesResult) => {
    router.push(`/owner/manage/${place.id}` as never);
  };

  const handleClaimPress = () => {
    router.push('/(tabs)/' as never);
  };

  if (isLoading && !isRefetching) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <OwnerHeader
          title={strings.owner.myPlaces.title}
          onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))}
        />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <OwnerHeader
          title={strings.owner.myPlaces.title}
          onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))}
        />
        <View style={[styles.centerContainer, { padding: spacing.xl }]}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
          />
          <Text
            style={[
              styles.errorText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
                marginTop: spacing.md,
                textAlign: 'center',
              },
            ]}
          >
            {strings.myPlaces.errorLoading}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => refetch()}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingHorizontal: spacing.xl,
                paddingVertical: spacing.sm + 2,
                marginTop: spacing.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <OwnerHeader
        title={strings.owner.myPlaces.title}
        onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))}
      />

      <FlatList
        data={places}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <OwnerPlaceCard
            place={item}
            overview={insightsMap.get(item.id)}
            onPress={() => handlePlacePress(item)}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          {
            padding: spacing.md,
            paddingBottom: spacing.xxl,
            flexGrow: places.length === 0 ? 1 : undefined,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View
              style={[
                styles.emptyIconCircle,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                  padding: spacing.xl,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="storefront-outline"
                size={52}
                color={colors.primary}
              />
            </View>

            <Text
              style={[
                styles.emptyTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.lg,
                  textAlign: 'center',
                },
              ]}
            >
              {strings.owner.myPlaces.emptyTitle}
            </Text>

            <Text
              style={[
                styles.emptySubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  textAlign: 'center',
                  marginTop: spacing.xs,
                  paddingHorizontal: spacing.lg,
                },
              ]}
            >
              {strings.owner.myPlaces.emptySubtitle}
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleClaimPress}
              style={[
                styles.claimButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.xl,
                  paddingVertical: spacing.md,
                  marginTop: spacing.xl,
                },
              ]}
            >
              <Text
                style={[
                  styles.claimButtonText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.owner.myPlaces.claimPlaceAction}
              </Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {},
  retryButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {},
  listContent: {},
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyIconCircle: {},
  emptyTitle: {},
  emptySubtitle: {},
  claimButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimButtonText: {},
});
