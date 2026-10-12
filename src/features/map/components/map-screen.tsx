import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { useNearbyPlaces, useUserLocation } from '../hooks';
import { PlaceItem } from '../types';
import { calculateRadiusFromRegion } from '../utils';
import { PlaceCard } from './place-card';
import { PlaceCardSkeleton } from './place-card-skeleton';
import { PlaceMarker } from './place-marker';

type ViewMode = 'map' | 'list';

export function MapScreenContent() {
  const router = useRouter();
  const { colors, isDark, radius, spacing, typography } = useTheme();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Initial center defaults to Bengaluru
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

  // Fetch nearby places
  const {
    places,
    isLoading,
    isError,
    isRefetching,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useNearbyPlaces(searchCenter, radiusM);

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
    mapRef.current?.animateToRegion(
      {
        ...DEFAULT_MAP_CENTER,
        ...DEFAULT_MAP_DELTA,
      },
      600
    );
  }, []);

  // Handle region change to show "Search this area" button
  const handleRegionChangeComplete = useCallback(
    (region: Region) => {
      setCurrentRegion(region);

      // Check distance from current search center
      const latDiff = Math.abs(region.latitude - searchCenter.latitude);
      const lngDiff = Math.abs(region.longitude - searchCenter.longitude);

      // If user moved significantly (approx 400m+ or zoomed), show search button
      if (latDiff > 0.004 || lngDiff > 0.004) {
        setShowSearchAreaBtn(true);
      }
    },
    [searchCenter]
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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Bar with Segmented Control */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === 'ios' ? 54 : 42,
            paddingBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <SegmentedControl<ViewMode>
          options={[
            {
              value: 'map',
              label: strings.map.tabs.map,
              icon: (
                <Ionicons
                  name="map-outline"
                  size={16}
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
                  size={16}
                  color={viewMode === 'list' ? colors.primary : colors.textMuted}
                />
              ),
            },
          ]}
          selected={viewMode}
          onChange={setViewMode}
        />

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
            onPress={() => setSelectedPlace(null)}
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

          {/* Floating "Search this area" Button */}
          {showSearchAreaBtn && (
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
                    shadowColor: '#000000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.15,
                    shadowRadius: 4,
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
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 4,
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

          {/* Map Empty / Error floating indicator */}
          {!isLoading && places.length === 0 && !selectedPlace && (
            <View
              style={[
                styles.emptyMapPill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  paddingVertical: spacing.xs,
                  paddingHorizontal: spacing.md,
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.1,
                  shadowRadius: 4,
                  elevation: 3,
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
                {strings.map.emptyTitle}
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
              ) : (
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
    zIndex: 10,
  },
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
