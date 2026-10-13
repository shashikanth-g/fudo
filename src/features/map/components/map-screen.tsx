import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Linking,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Region } from 'react-native-maps';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, SegmentedControl } from '@/components';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_DELTA, strings } from '@/config';
import { checkBackend, HealthStatus } from '@/lib/health';
import { useTheme } from '@/theme';
import {
  useMapFilters,
  useNearbyPlaces,
  useUserLocation,
} from '../hooks';
import { PlaceItem } from '../types';
import { calculateRadiusFromRegion } from '../utils';
import { CategoryChips } from './category-chips';
import { FilterRow } from './filter-row';
import { FiltersSheet } from './filters-sheet';
import { PlaceCard } from './place-card';
import { PlaceCardSkeleton } from './place-card-skeleton';
import { PlaceMarker } from './place-marker';
import { PriceSheet } from './price-sheet';
import { SearchBar } from './search-bar';

type ViewMode = 'map' | 'list';

export function MapScreenContent() {
  const router = useRouter();
  const { colors, isDark, radius, spacing, typography } = useTheme();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Filters hook
  const filters = useMapFilters();

  // Bottom sheets
  const [showPriceSheet, setShowPriceSheet] = useState(false);
  const [showFiltersSheet, setShowFiltersSheet] = useState(false);

  // Search center & radius
  const [searchCenter, setSearchCenter] = useState(DEFAULT_MAP_CENTER);
  const [radiusM, setRadiusM] = useState<number>(5000);

  // Map reference & interaction state
  const mapRef = useRef<MapView>(null);
  const [currentRegion, setCurrentRegion] = useState<Region>({
    ...DEFAULT_MAP_CENTER,
    ...DEFAULT_MAP_DELTA,
  });
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);

  // User location
  const userLocation = useUserLocation();
  const hasCenteredOnUser = useRef(false);

  // When text query is set, search radius is 20 km (20000 m)
  const isTextQueryActive = filters.query.trim().length > 0;
  const effectiveRadiusM = isTextQueryActive ? 20000 : radiusM;

  // Build options for useNearbyPlaces
  const queryTypes = useMemo(() => {
    return filters.selectedType !== 'all' ? [filters.selectedType] : null;
  }, [filters.selectedType]);

  const nearbyOptions = useMemo(
    () => ({
      q: filters.query,
      types: queryTypes,
      tiers: filters.tiers.length > 0 ? filters.tiers : null,
      diets: filters.diets.length > 0 ? filters.diets : null,
      minRating: filters.minRating > 0 ? filters.minRating : undefined,
      openNow: filters.openNow,
    }),
    [
      filters.query,
      queryTypes,
      filters.tiers,
      filters.diets,
      filters.minRating,
      filters.openNow,
    ]
  );

  // Fetch nearby places with keepPreviousData
  const {
    places,
    isLoading,
    isError,
    isRefetching,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useNearbyPlaces(searchCenter, effectiveRadiusM, nearbyOptions);

  // Fit map coordinates when a text query yields results
  const lastFittedQueryRef = useRef<string>('');

  useEffect(() => {
    const trimmed = filters.query.trim();
    if (trimmed.length > 0 && places.length > 0) {
      if (lastFittedQueryRef.current !== trimmed) {
        lastFittedQueryRef.current = trimmed;
        const coords = places
          .filter(
            p =>
              (p.place_lat ?? p.latitude) != null &&
              (p.place_lng ?? p.longitude) != null
          )
          .map(p => ({
            latitude: (p.place_lat ?? p.latitude) as number,
            longitude: (p.place_lng ?? p.longitude) as number,
          }));

        if (coords.length > 0) {
          mapRef.current?.fitToCoordinates(coords, {
            edgePadding: { top: 120, right: 40, bottom: 140, left: 40 },
            animated: true,
          });
        }
      }
    } else if (trimmed.length === 0) {
      lastFittedQueryRef.current = '';
    }
  }, [filters.query, places]);

  // Backend health check (dev-only)
  useEffect(() => {
    let isMounted = true;
    checkBackend().then(res => {
      if (isMounted) setHealth(res);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // When user location is granted, center on the user once
  useEffect(() => {
    if (
      userLocation.status === 'granted' &&
      userLocation.coords &&
      !hasCenteredOnUser.current
    ) {
      hasCenteredOnUser.current = true;
      const newCenter = {
        latitude: userLocation.coords.latitude,
        longitude: userLocation.coords.longitude,
      };
      setSearchCenter(newCenter);
      mapRef.current?.animateToRegion(
        {
          ...newCenter,
          ...DEFAULT_MAP_DELTA,
        },
        600
      );
    }
  }, [userLocation]);

  // Recenter map on user location
  const handleRecenterOnUser = useCallback(() => {
    if (userLocation.status === 'granted' && userLocation.coords) {
      const coords = {
        latitude: userLocation.coords.latitude,
        longitude: userLocation.coords.longitude,
      };
      setSearchCenter(coords);
      setSelectedPlace(null);
      mapRef.current?.animateToRegion(
        {
          ...coords,
          ...DEFAULT_MAP_DELTA,
        },
        500
      );
    } else if (userLocation.status === 'denied') {
      Linking.openSettings();
    }
  }, [userLocation]);

  // Recenter on Bengaluru (Explore Bengaluru button)
  const handleExploreBengaluru = useCallback(() => {
    setSearchCenter(DEFAULT_MAP_CENTER);
    setRadiusM(5000);
    setShowSearchAreaBtn(false);
    setSelectedPlace(null);
    filters.reset();
    mapRef.current?.animateToRegion(
      {
        ...DEFAULT_MAP_CENTER,
        ...DEFAULT_MAP_DELTA,
      },
      600
    );
  }, [filters]);

  // Handle region change to show "Search this area" button
  const handleRegionChangeComplete = useCallback(
    (region: Region) => {
      setCurrentRegion(region);

      // Only show "Search this area" if no active text query is driving the search
      if (!isTextQueryActive) {
        const latDiff = Math.abs(region.latitude - searchCenter.latitude);
        const lngDiff = Math.abs(region.longitude - searchCenter.longitude);

        if (latDiff > 0.004 || lngDiff > 0.004) {
          setShowSearchAreaBtn(true);
        }
      }
    },
    [searchCenter, isTextQueryActive]
  );

  // Trigger search around new visible region
  const handleSearchThisArea = useCallback(() => {
    const newRadius = calculateRadiusFromRegion(currentRegion.latitudeDelta);
    setSearchCenter({
      latitude: currentRegion.latitude,
      longitude: currentRegion.longitude,
    });
    setRadiusM(newRadius);
    setShowSearchAreaBtn(false);
    setSelectedPlace(null);
  }, [currentRegion]);

  const navigateToPlace = useCallback(
    (id: string) => {
      router.push(`/place/${id}` as Href);
    },
    [router]
  );

  // List view render item
  const renderPlaceItem = useCallback(
    ({ item }: { item: PlaceItem }) => (
      <PlaceCard
        place={item}
        onPress={() => navigateToPlace(item.id)}
        style={{ marginBottom: spacing.md }}
      />
    ),
    [navigateToPlace, spacing.md]
  );

  // Results header text
  const resultsHeaderText = useMemo(() => {
    const trimmed = filters.query.trim();
    if (trimmed.length > 0) {
      return places.length === 1
        ? strings.map.placeForQuery.replace('{query}', trimmed)
        : strings.map.placesForQuery
            .replace('{count}', String(places.length))
            .replace('{query}', trimmed);
    }
    if (filters.hasActiveFilters) {
      return places.length === 1
        ? strings.map.placeFound
        : strings.map.placesFound.replace('{count}', String(places.length));
    }
    return null;
  }, [filters.query, filters.hasActiveFilters, places.length]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header Controls (Visible in both Map and List views) */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === 'ios' ? 52 : 38,
            paddingBottom: spacing.xs,
          },
        ]}
      >
        {/* 1. Search Bar */}
        <View style={{ paddingHorizontal: spacing.md, marginBottom: spacing.xs }}>
          <SearchBar
            value={filters.query}
            onChangeText={filters.setQuery}
            onSubmit={filters.setQuery}
            onClear={filters.clearQuery}
          />
        </View>

        {/* 2. Category Chips Row */}
        <View style={{ marginBottom: spacing.xs }}>
          <CategoryChips
            selectedType={filters.selectedType}
            onSelectType={filters.setSelectedType}
          />
        </View>

        {/* 3. Filter Row & Map/List Toggle */}
        <View style={[styles.filterAndToggleRow, { paddingHorizontal: spacing.md }]}>
          <FilterRow
            openNow={filters.openNow}
            onToggleOpenNow={filters.toggleOpenNow}
            selectedTiersCount={filters.tiers.length}
            onPressPrice={() => setShowPriceSheet(true)}
            activeCount={filters.activeCount}
            onPressFilters={() => setShowFiltersSheet(true)}
          />

          <View style={styles.toggleWrapper}>
            <SegmentedControl<ViewMode>
              options={[
                {
                  value: 'map',
                  label: strings.map.tabs.map,
                  icon: (
                    <Ionicons
                      name="map-outline"
                      size={14}
                      color={viewMode === 'map' ? colors.primary : colors.textMuted}
                    />
                  ),
                },
                {
                  value: 'list',
                  label: strings.map.tabs.list,
                  icon: (
                    <Ionicons
                      name="list-outline"
                      size={14}
                      color={viewMode === 'list' ? colors.primary : colors.textMuted}
                    />
                  ),
                },
              ]}
              selected={viewMode}
              onChange={setViewMode}
            />
          </View>
        </View>

        {/* 4. Results Header (Active Query or Filters) */}
        {resultsHeaderText && (
          <View
            style={[
              styles.resultsHeaderRow,
              {
                paddingHorizontal: spacing.md,
                paddingTop: spacing.xs,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.resultsHeaderText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {resultsHeaderText}
            </Text>

            <TouchableOpacity
              onPress={isTextQueryActive ? filters.clearQuery : filters.reset}
              accessibilityRole="button"
              accessibilityLabel={strings.map.clearFilters}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.clearHeaderBtn}
            >
              <Ionicons
                name="close-circle"
                size={16}
                color={colors.textMuted}
                style={{ marginRight: 2 }}
              />
              <Text
                style={[
                  styles.clearHeaderText,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {isTextQueryActive ? strings.map.clearSearch : strings.map.clearFilters}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Location Denied Banner */}
        {userLocation.status === 'denied' && (
          <View
            style={[
              styles.locationBanner,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.xs,
                paddingHorizontal: spacing.sm,
                marginHorizontal: spacing.md,
                marginTop: spacing.xs,
              },
            ]}
          >
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.primary}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.locationBannerText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {strings.map.locationOffBanner}
            </Text>
            <TouchableOpacity
              onPress={() => Linking.openSettings()}
              accessibilityRole="button"
              accessibilityLabel={strings.map.openSettings}
            >
              <Text
                style={[
                  styles.openSettingsText,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.xs,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                {strings.map.openSettings}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Main Content: Map or List */}
      {viewMode === 'map' ? (
        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            showsUserLocation={userLocation.status === 'granted'}
            showsMyLocationButton={false}
            initialRegion={{
              ...DEFAULT_MAP_CENTER,
              ...DEFAULT_MAP_DELTA,
            }}
            onRegionChangeComplete={handleRegionChangeComplete}
            onPress={() => {
              setSelectedPlace(null);
              Keyboard.dismiss();
            }}
          >
            {places.map(place => (
              <PlaceMarker
                key={place.id}
                place={place}
                isSelected={selectedPlace?.id === place.id}
                onPress={setSelectedPlace}
              />
            ))}
          </MapView>

          {/* Floating "Search this area" Button (Hidden during text query) */}
          {showSearchAreaBtn && !isTextQueryActive && (
            <View style={styles.floatingSearchWrapper}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSearchThisArea}
                accessibilityRole="button"
                accessibilityLabel={strings.map.searchThisArea}
                style={[
                  styles.searchAreaButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.full,
                    paddingVertical: spacing.xs + 2,
                    paddingHorizontal: spacing.md,
                    elevation: 4,
                  },
                ]}
              >
                <Ionicons
                  name="refresh"
                  size={15}
                  color={colors.primary}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.searchAreaText,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.map.searchThisArea}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Floating "My Location" Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleRecenterOnUser}
            accessibilityRole="button"
            accessibilityLabel={strings.map.myLocation}
            style={[
              styles.myLocationButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.full,
                bottom: selectedPlace ? 140 : 36,
                elevation: 4,
              },
            ]}
          >
            <Ionicons
              name={userLocation.status === 'granted' ? 'locate' : 'locate-outline'}
              size={22}
              color={colors.primary}
            />
          </TouchableOpacity>

          {/* Floating Selected Place Card */}
          {selectedPlace && (
            <View style={[styles.selectedCardWrapper, { padding: spacing.md }]}>
              <PlaceCard
                place={selectedPlace}
                variant="compact"
                onPress={() => navigateToPlace(selectedPlace.id)}
              />
            </View>
          )}

          {/* Map Empty / Filters State floating indicator */}
          {!isLoading && places.length === 0 && !selectedPlace && (
            <View
              style={[
                styles.emptyMapPill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  paddingVertical: spacing.xs + 2,
                  paddingHorizontal: spacing.md,
                  elevation: 4,
                },
              ]}
            >
              <Text
                style={[
                  styles.emptyMapText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {filters.hasActiveFilters
                  ? strings.map.noPlacesFound
                  : strings.map.emptyTitle}
              </Text>
            </View>
          )}
        </View>
      ) : (
        /* List View */
        <View style={styles.listContainer}>
          <FlatList
            data={places}
            keyExtractor={item => item.id}
            renderItem={renderPlaceItem}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
            onEndReached={() => {
              if (hasNextPage && !isFetchingNextPage) {
                fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.5}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={refetch}
                tintColor={colors.primary}
              />
            }
            ListEmptyComponent={
              isLoading ? (
                <View>
                  <PlaceCardSkeleton />
                  <PlaceCardSkeleton />
                  <PlaceCardSkeleton />
                </View>
              ) : isError ? (
                <View style={styles.stateCenter}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={48}
                    color={colors.danger}
                    style={{ marginBottom: spacing.sm }}
                  />
                  <Text
                    style={[
                      styles.stateTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.lg,
                        marginBottom: spacing.xs,
                      },
                    ]}
                  >
                    {strings.map.errorLoading}
                  </Text>
                  <Button
                    title={strings.map.retry}
                    onPress={() => refetch()}
                    variant="primary"
                    style={{ marginTop: spacing.md }}
                  />
                </View>
              ) : filters.hasActiveFilters ? (
                /* Search / Filter Empty State */
                <View style={styles.stateCenter}>
                  <Ionicons
                    name="search-outline"
                    size={48}
                    color={colors.textMuted}
                    style={{ marginBottom: spacing.sm }}
                  />
                  <Text
                    style={[
                      styles.stateTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.lg,
                        marginBottom: spacing.xs,
                      },
                    ]}
                  >
                    {strings.map.noPlacesFound}
                  </Text>
                  <Text
                    style={[
                      styles.stateSubtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                        marginBottom: spacing.lg,
                        textAlign: 'center',
                      },
                    ]}
                  >
                    {strings.map.noPlacesFoundTips}
                  </Text>
                  <Button
                    title={strings.map.clearFilters}
                    onPress={filters.reset}
                    variant="primary"
                  />
                </View>
              ) : (
                /* Default Location Empty State */
                <View style={styles.stateCenter}>
                  <Ionicons
                    name="restaurant-outline"
                    size={48}
                    color={colors.textMuted}
                    style={{ marginBottom: spacing.sm }}
                  />
                  <Text
                    style={[
                      styles.stateTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.lg,
                        marginBottom: spacing.xs,
                      },
                    ]}
                  >
                    {strings.map.emptyTitle}
                  </Text>
                  <Text
                    style={[
                      styles.stateSubtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                        marginBottom: spacing.lg,
                        textAlign: 'center',
                      },
                    ]}
                  >
                    {strings.map.emptySubtitle}
                  </Text>
                  <Button
                    title={strings.map.exploreBengaluru}
                    onPress={handleExploreBengaluru}
                    variant="primary"
                  />
                </View>
              )
            }
            ListFooterComponent={
              isFetchingNextPage ? (
                <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : null
            }
          />
        </View>
      )}

      {/* Price Bottom Sheet */}
      <PriceSheet
        visible={showPriceSheet}
        selectedTiers={filters.tiers}
        onApply={filters.setTiers}
        onClose={() => setShowPriceSheet(false)}
      />

      {/* Full Filters Bottom Sheet */}
      <FiltersSheet
        visible={showFiltersSheet}
        tiers={filters.tiers}
        diets={filters.diets}
        minRating={filters.minRating}
        onApply={filters.applyFilters}
        onClose={() => setShowFiltersSheet(false)}
      />

      {/* Dev-only Backend Status Line */}
      {__DEV__ && health !== null && (
        <View
          style={[
            styles.devStatusWrapper,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingVertical: spacing.xs,
            },
          ]}
        >
          <Text
            style={[
              styles.devStatusText,
              {
                color: health.ok ? colors.success : colors.danger,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {health.ok ? 'Backend: connected' : `Backend: error - ${health.message}`}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    borderBottomWidth: 1,
    zIndex: 20,
  },
  filterAndToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleWrapper: {
    width: 140,
    marginLeft: 8,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  resultsHeaderText: {},
  clearHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clearHeaderText: {},
  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  locationBannerText: {},
  openSettingsText: {},
  mapContainer: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  floatingSearchWrapper: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  searchAreaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  searchAreaText: {},
  myLocationButton: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    zIndex: 5,
  },
  selectedCardWrapper: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    zIndex: 6,
  },
  emptyMapPill: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    borderWidth: 1,
    zIndex: 4,
  },
  emptyMapText: {
    textAlign: 'center',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
  stateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 24,
  },
  stateTitle: {
    textAlign: 'center',
  },
  stateSubtitle: {
    textAlign: 'center',
  },
  devStatusWrapper: {
    alignItems: 'center',
    borderTopWidth: 1,
  },
  devStatusText: {},
});
