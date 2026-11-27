import { Button, SegmentedControl } from '@/components';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_DELTA, strings } from '@/config';
import { useProfile } from '@/features/auth';
import { checkBackend, HealthStatus } from '@/lib/health';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useMapFilters,
  useNearbyPlaces,
  useOnlineStatus,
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
import { useMyRestriction } from '@/features/moderation';
import { StoriesNearbyStrip } from '@/features/stories';

type ViewMode = 'map' | 'list';

export function MapScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, radius, spacing, typography } = useTheme();
  const { isRestricted, checkRestrictedAction } = useMyRestriction();
  const { data: profile } = useProfile();
  const isOwner = profile?.account_type === 'owner';

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const handleSuggestPlace = () => {
    if (checkRestrictedAction()) return;
    router.push('/suggest-place' as Href);
  };

  // Online network connectivity
  const isOnline = useOnlineStatus();
  const isOffline = !isOnline;

  // Filters hook
  const filters = useMapFilters();

  // Bottom sheets
  const [showPriceSheet, setShowPriceSheet] = useState(false);
  const [showFiltersSheet, setShowFiltersSheet] = useState(false);

  // Search center & base radius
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

  const userLat = userLocation?.coords?.latitude;
  const userLng = userLocation?.coords?.longitude;

  const userCoords = useMemo(() => {
    if (userLat != null && userLng != null) {
      return {
        lat: userLat,
        lng: userLng,
      };
    }
    return {
      lat: DEFAULT_MAP_CENTER.latitude,
      lng: DEFAULT_MAP_CENTER.longitude,
    };
  }, [userLat, userLng]);

  // Wider area search key (set to current filter key when user taps Search a wider area)
  const [widerAreaFilterKey, setWiderAreaFilterKey] = useState<string | null>(null);

  const currentFilterKey = useMemo(() => {
    return [
      filters.query.trim(),
      filters.selectedType,
      filters.openNow,
      filters.tiers.join(','),
      filters.diets.join(','),
      filters.minRating,
    ].join('|');
  }, [
    filters.query,
    filters.selectedType,
    filters.openNow,
    filters.tiers,
    filters.diets,
    filters.minRating,
  ]);

  const searchWiderArea = widerAreaFilterKey === currentFilterKey;

  const isTextQueryActive = filters.query.trim().length > 0;
  const isChipOrFilterActive =
    filters.selectedType !== 'all' ||
    filters.openNow ||
    filters.tiers.length > 0 ||
    filters.diets.length > 0 ||
    filters.minRating > 0;

  // Radius calculation:
  // - If text query or wider area search: 20 km
  // - If any chip or filter is active: max(region radius, 10 km)
  // - Otherwise: visible map region radius
  const effectiveRadiusM = useMemo(() => {
    if (isTextQueryActive || searchWiderArea) {
      return 20000;
    }
    if (isChipOrFilterActive) {
      return Math.max(radiusM, 10000);
    }
    return radiusM;
  }, [isTextQueryActive, searchWiderArea, isChipOrFilterActive, radiusM]);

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
    isPaused,
    isRefetching,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useNearbyPlaces(searchCenter, effectiveRadiusM, nearbyOptions);

  const handleRefresh = useRefreshHandler(refetch);

  // Fit map coordinates when a text query, filter, or wider search yields results
  const activeSearchKey = useMemo(() => {
    return [
      filters.query.trim(),
      filters.selectedType,
      filters.openNow,
      filters.tiers.join(','),
      filters.diets.join(','),
      filters.minRating,
      searchWiderArea ? 'wider' : 'normal',
    ].join('|');
  }, [
    filters.query,
    filters.selectedType,
    filters.openNow,
    filters.tiers,
    filters.diets,
    filters.minRating,
    searchWiderArea,
  ]);

  const lastFittedKeyRef = useRef<string>('');

  useEffect(() => {
    const hasActiveSearch = isTextQueryActive || isChipOrFilterActive || searchWiderArea;
    if (hasActiveSearch && places.length > 0) {
      if (lastFittedKeyRef.current !== activeSearchKey) {
        lastFittedKeyRef.current = activeSearchKey;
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
    } else if (!hasActiveSearch) {
      lastFittedKeyRef.current = '';
    }
  }, [activeSearchKey, isTextQueryActive, isChipOrFilterActive, searchWiderArea, places]);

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
    setWiderAreaFilterKey(null);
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
    setWiderAreaFilterKey(null);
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
    if (filters.hasActiveFilters || searchWiderArea) {
      return places.length === 1
        ? strings.map.placeFound
        : strings.map.placesFound.replace('{count}', String(places.length));
    }
    return null;
  }, [filters.query, filters.hasActiveFilters, searchWiderArea, places.length]);

  const hasInlineError = (isError || isPaused) && places.length > 0;
  const isSearchErrorOrPaused = (isError || isPaused) && places.length === 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header Controls (Visible in both Map and List views) */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 16) + 4,
            paddingBottom: 4,
          },
        ]}
      >
        {/* Slim Offline Banner (Top of Map Tab) */}
        {isOffline && (
          <View
            style={[
              styles.offlineBanner,
              {
                backgroundColor: colors.surfaceSubtle,
                borderBottomColor: colors.border,
                paddingHorizontal: spacing.md,
                paddingVertical: 5,
              },
            ]}
          >
            <Ionicons
              name="cloud-offline-outline"
              size={14}
              color={colors.textMuted}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.offlineBannerText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {strings.map.offlineBanner}
            </Text>
          </View>
        )}

        {/* Row (a): Search Bar */}
        <View style={[styles.headerRow, { paddingHorizontal: spacing.md }]}>
          <SearchBar
            value={filters.query}
            onChangeText={filters.setQuery}
            onSubmit={filters.setQuery}
            onClear={filters.clearQuery}
          />
        </View>

        {/* Row (b): Category Chips (Horizontal Scroll) */}
        <View style={styles.headerRow}>
          <CategoryChips
            selectedType={filters.selectedType}
            onSelectType={filters.setSelectedType}
          />
        </View>

        {/* Row (c): Filter Row: Open now, Price, Filters (Horizontal Scroll) */}
        <View style={styles.headerRow}>
          <FilterRow
            openNow={filters.openNow}
            onToggleOpenNow={filters.toggleOpenNow}
            selectedTiersCount={filters.tiers.length}
            onPressPrice={() => setShowPriceSheet(true)}
            activeCount={filters.activeCount}
            onPressFilters={() => setShowFiltersSheet(true)}
          />
        </View>

        {/* Row (d): Map | List Segmented Control on its own full-width row */}
        <View style={[styles.headerRow, { paddingHorizontal: spacing.md }]}>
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

        {/* Results Header (Active Query or Filters) */}
        {resultsHeaderText && (
          <View
            style={[
              styles.resultsHeaderRow,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: 2,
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
              onPress={() => {
                setWiderAreaFilterKey(null);
                if (isTextQueryActive) {
                  filters.clearQuery();
                } else {
                  filters.reset();
                }
              }}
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

        {/* Small Inline Error Banner (Request failed/paused but older results on screen) */}
        {hasInlineError && (
          <View
            style={[
              styles.inlineErrorBanner,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: 5,
                paddingHorizontal: spacing.sm,
                marginHorizontal: spacing.md,
                marginTop: 2,
                marginBottom: 2,
              },
            ]}
          >
            <Ionicons
              name="alert-circle-outline"
              size={14}
              color={colors.danger}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.inlineErrorText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {strings.map.inlineErrorRefresh}
            </Text>
            <TouchableOpacity
              onPress={() => refetch()}
              accessibilityRole="button"
              accessibilityLabel={strings.map.retry}
            >
              <Text
                style={[
                  styles.inlineRetryText,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.xs,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                {strings.map.retry}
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
                marginTop: 2,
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

          {/* Floating "Add a place" Button (Owners only) */}
          {isOwner && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/add-place' as Href)}
              accessibilityRole="button"
              accessibilityLabel={strings.addPlace.title}
              style={[
                styles.floatingAddPlaceButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  bottom: selectedPlace ? 192 : 88,
                  paddingVertical: spacing.xs + 2,
                  paddingHorizontal: spacing.sm + 2,
                  elevation: 4,
                },
              ]}
            >
              <Ionicons name="add" size={16} color={colors.primary} style={{ marginRight: 4 }} />
              <Text
                style={[
                  styles.floatingAddPlaceText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.addPlace.title}
              </Text>
            </TouchableOpacity>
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

          {/* Map Empty / Network Error / Filters State Floating Card */}
          {!isLoading && places.length === 0 && !selectedPlace && (
            <View
              style={[
                styles.emptyMapCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  elevation: 4,
                },
              ]}
            >
              {isSearchErrorOrPaused ? (
                <>
                  <Text
                    style={[
                      styles.emptyMapTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.sm,
                        textAlign: 'center',
                        marginBottom: 2,
                      },
                    ]}
                  >
                    {isOffline || isPaused
                      ? strings.map.offlineErrorTitle
                      : strings.map.errorLoading}
                  </Text>
                  <Text
                    style={[
                      styles.emptyMapSubtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        textAlign: 'center',
                        marginBottom: spacing.sm,
                      },
                    ]}
                  >
                    {isOffline || isPaused
                      ? strings.map.offlineErrorSubtitle
                      : strings.map.errorLoadingSubtitle}
                  </Text>
                  <Button
                    title={strings.map.retry}
                    onPress={() => refetch()}
                    variant="primary"
                  />
                </>
              ) : isChipOrFilterActive || isTextQueryActive || searchWiderArea ? (
                <>
                  <Text
                    style={[
                      styles.emptyMapTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.sm,
                        textAlign: 'center',
                        marginBottom: 2,
                      },
                    ]}
                  >
                    {strings.map.noPlacesFound}
                  </Text>
                  <Text
                    style={[
                      styles.emptyMapSubtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        textAlign: 'center',
                        marginBottom: spacing.sm,
                      },
                    ]}
                  >
                    {strings.map.noPlacesFoundTips}
                  </Text>
                  <View style={styles.emptyMapBtnRow}>
                    {!searchWiderArea && (
                      <Button
                        title={strings.map.searchWiderArea}
                        onPress={() => setWiderAreaFilterKey(currentFilterKey)}
                        variant="primary"
                        style={{ marginRight: spacing.xs, flex: 1 }}
                      />
                    )}
                    <Button
                      title={strings.map.clearFilters}
                      onPress={() => {
                        setWiderAreaFilterKey(null);
                        filters.reset();
                      }}
                      variant={searchWiderArea ? 'primary' : 'outline'}
                      style={{ flex: 1 }}
                    />
                  </View>
                  {isOwner ? (
                    <Button
                      title={strings.addPlace.title}
                      onPress={() => router.push('/add-place' as Href)}
                      variant="outline"
                      leftIcon={<Ionicons name="add" size={14} color={colors.primary} />}
                      style={{ marginTop: spacing.xs }}
                    />
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleSuggestPlace}
                      accessibilityRole="button"
                      accessibilityLabel={strings.suggestions.mapNoResultsButton}
                      style={{ marginTop: spacing.xs, alignItems: 'center', padding: spacing.xs, opacity: isRestricted ? 0.4 : 1 }}
                    >
                      <Text
                        style={{
                          color: colors.primary,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                          textDecorationLine: 'underline',
                        }}
                      >
                        {strings.suggestions.mapNoResultsButton}
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : (
                <>
                  <Text
                    style={[
                      styles.emptyMapText,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.xs,
                        textAlign: 'center',
                      },
                    ]}
                  >
                    {strings.map.emptyTitle}
                  </Text>
                  <View style={{ marginTop: spacing.sm }}>
                    {isOwner ? (
                      <Button
                        title={strings.addPlace.title}
                        onPress={() => router.push('/add-place' as Href)}
                        variant="outline"
                        leftIcon={<Ionicons name="add" size={14} color={colors.primary} />}
                      />
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleSuggestPlace}
                        accessibilityRole="button"
                        accessibilityLabel={strings.suggestions.mapNoResultsButton}
                        style={{ alignItems: 'center', padding: spacing.xs, opacity: isRestricted ? 0.4 : 1 }}
                      >
                        <Text
                          style={{
                            color: colors.primary,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                            textDecorationLine: 'underline',
                          }}
                        >
                          {strings.suggestions.mapNoResultsButton}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}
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
            ListHeaderComponent={
              <StoriesNearbyStrip
                coords={userCoords}
                isFocused={viewMode === 'list'}
              />
            }
            onEndReached={() => {
              if (hasNextPage && !isFetchingNextPage) {
                fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.5}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={handleRefresh}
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
              ) : isSearchErrorOrPaused ? (
                /* Offline / Network Paused / Error State */
                <View style={styles.stateCenter}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={48}
                    color={isOffline || isPaused ? colors.textMuted : colors.danger}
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
                    {isOffline || isPaused
                      ? strings.map.offlineErrorTitle
                      : strings.map.errorLoading}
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
                    {isOffline || isPaused
                      ? strings.map.offlineErrorSubtitle
                      : strings.map.errorLoadingSubtitle}
                  </Text>
                  <Button
                    title={strings.map.retry}
                    onPress={() => refetch()}
                    variant="primary"
                    style={{ marginTop: spacing.xs }}
                  />
                </View>
              ) : isChipOrFilterActive || isTextQueryActive || searchWiderArea ? (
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
                  <View style={styles.emptyActionsColumn}>
                    {!searchWiderArea && (
                      <Button
                        title={strings.map.searchWiderArea}
                        onPress={() => setWiderAreaFilterKey(currentFilterKey)}
                        variant="primary"
                        style={{ marginBottom: spacing.sm, minWidth: 220 }}
                      />
                    )}
                    <Button
                      title={strings.map.clearFilters}
                      onPress={() => {
                        setWiderAreaFilterKey(null);
                        filters.reset();
                      }}
                      variant={searchWiderArea ? 'primary' : 'outline'}
                      style={{ minWidth: 220 }}
                    />
                    {isOwner ? (
                      <Button
                        title={strings.addPlace.title}
                        onPress={() => router.push('/add-place' as Href)}
                        variant="outline"
                        leftIcon={<Ionicons name="add" size={16} color={colors.primary} />}
                        style={{ marginTop: spacing.xs, minWidth: 220 }}
                      />
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleSuggestPlace}
                        accessibilityRole="button"
                        accessibilityLabel={strings.suggestions.mapNoResultsButton}
                        style={{ marginTop: spacing.sm, alignItems: 'center', padding: spacing.xs, opacity: isRestricted ? 0.4 : 1 }}
                      >
                        <Text
                          style={{
                            color: colors.primary,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.sm,
                            textDecorationLine: 'underline',
                          }}
                        >
                          {strings.suggestions.mapNoResultsButton}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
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
                  {isOwner ? (
                    <Button
                      title={strings.addPlace.title}
                      onPress={() => router.push('/add-place' as Href)}
                      variant="outline"
                      leftIcon={<Ionicons name="add" size={16} color={colors.primary} />}
                      style={{ marginTop: spacing.sm }}
                    />
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleSuggestPlace}
                      accessibilityRole="button"
                      accessibilityLabel={strings.suggestions.mapNoResultsButton}
                      style={{ marginTop: spacing.md, alignItems: 'center', padding: spacing.xs, opacity: isRestricted ? 0.4 : 1 }}
                    >
                      <Text
                        style={{
                          color: colors.primary,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                          textDecorationLine: 'underline',
                        }}
                      >
                        {strings.suggestions.mapNoResultsButton}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )
            }
            ListFooterComponent={
              isFetchingNextPage ? (
                <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : undefined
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  offlineBannerText: {},
  headerRow: {
    marginBottom: 4,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  resultsHeaderText: {},
  clearHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clearHeaderText: {},
  inlineErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  inlineErrorText: {},
  inlineRetryText: {},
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
  floatingAddPlaceButton: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    zIndex: 5,
  },
  floatingAddPlaceText: {},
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
  emptyMapCard: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    borderWidth: 1,
    zIndex: 4,
  },
  emptyMapTitle: {},
  emptyMapSubtitle: {},
  emptyMapText: {},
  emptyMapBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  emptyActionsColumn: {
    alignItems: 'center',
  },
  devStatusWrapper: {
    alignItems: 'center',
    borderTopWidth: 1,
  },
  devStatusText: {},
});
