import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_MAP_CENTER, PLACE_TYPE_LABELS, strings } from '@/config';
import { useMyFavourites } from '@/features/favourites';
import { searchPlaces } from '@/features/map/api';
import { useUserLocation } from '@/features/map/hooks';
import { useTheme } from '@/theme';
import { PlaceType } from '@/types/database';

export interface SelectedPlace {
  id: string;
  name: string;
  place_type?: PlaceType | string;
  distance_m?: number | null;
}

export interface PlacePickerProps {
  selectedPlace: SelectedPlace | null;
  onSelectPlace: (place: SelectedPlace | null) => void;
}

interface SearchResultItem {
  id: string;
  name: string;
  place_type: PlaceType;
  distance_m: number | null;
}

export const PlacePicker = memo(function PlacePicker({
  selectedPlace,
  onSelectPlace,
}: PlacePickerProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const userLocation = useUserLocation();
  const lat =
    userLocation.status === 'granted'
      ? userLocation.coords?.lat ?? DEFAULT_MAP_CENTER.latitude
      : DEFAULT_MAP_CENTER.latitude;
  const lng =
    userLocation.status === 'granted'
      ? userLocation.coords?.lng ?? DEFAULT_MAP_CENTER.longitude
      : DEFAULT_MAP_CENTER.longitude;

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Saved places shortcut (from favourites)
  const { data: favouritesPages, isLoading: isFavLoading } = useMyFavourites('want_to_visit');
  const savedPlaces = favouritesPages?.pages?.flat() ?? [];

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Execute search when debouncedQuery changes
  useEffect(() => {
    let isCancelled = false;

    if (!debouncedQuery) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    async function runSearch() {
      setIsSearching(true);
      try {
        const places = await searchPlaces({
          q: debouncedQuery,
          lat,
          lng,
          radiusM: 50000, // 50 km
          pageSize: 20,
        });

        if (!isCancelled) {
          setSearchResults(
            places.map(p => ({
              id: p.id,
              name: p.name,
              place_type: p.place_type,
              distance_m: p.distance_m,
            }))
          );
        }
      } catch {
        if (!isCancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }

    runSearch();

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery, lat, lng]);

  const handleSelect = useCallback(
    (item: SearchResultItem | { id: string; name: string; place_type: PlaceType; distance_m?: number | null }) => {
      onSelectPlace({
        id: item.id,
        name: item.name,
        place_type: item.place_type,
        distance_m: item.distance_m ?? null,
      });
    },
    [onSelectPlace]
  );

  const formatDistance = (distanceM: number | null | undefined): string | null => {
    if (typeof distanceM !== 'number') return null;
    if (distanceM < 1000) return `${Math.round(distanceM)} m`;
    return `${(distanceM / 1000).toFixed(1)} km`;
  };

  // If a place is selected, show selected place banner
  if (selectedPlace) {
    const typeLabel =
      selectedPlace.place_type &&
      selectedPlace.place_type in PLACE_TYPE_LABELS
        ? PLACE_TYPE_LABELS[selectedPlace.place_type as PlaceType]
        : null;

    return (
      <View style={styles.container}>
        <View
          style={[
            styles.selectedCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.primary,
              borderRadius: radius.md,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.selectedLeft}>
            <View
              style={[
                styles.iconBox,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Ionicons name="restaurant" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text
                style={[
                  styles.selectedTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {selectedPlace.name}
              </Text>
              {typeLabel && (
                <Text
                  style={[
                    styles.selectedType,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      marginTop: 2,
                    },
                  ]}
                >
                  {typeLabel}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onSelectPlace(null)}
            accessibilityRole="button"
            accessibilityLabel={strings.posts.place.changePlace}
            style={[
              styles.changeButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.changeButtonText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.posts.place.changePlace}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search Bar Input */}
      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.sm,
          },
        ]}
      >
        <Ionicons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={strings.posts.place.searchPlaceholder}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.searchInput,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.base,
              paddingVertical: spacing.sm + 2,
              paddingHorizontal: spacing.sm,
            },
          ]}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Loading Indicator */}
      {isSearching && (
        <View style={[styles.loadingBox, { paddingVertical: spacing.md }]}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      )}

      {/* Search Results */}
      {debouncedQuery.length > 0 && !isSearching && (
        <View style={{ marginTop: spacing.md }}>
          {searchResults.length > 0 ? (
            <FlatList
              data={searchResults}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => {
                const typeLabel =
                  item.place_type in PLACE_TYPE_LABELS
                    ? PLACE_TYPE_LABELS[item.place_type]
                    : item.place_type;
                const distanceStr = formatDistance(item.distance_m);

                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleSelect(item)}
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    style={[
                      styles.placeItem,
                      {
                        borderBottomColor: colors.border,
                        paddingVertical: spacing.sm + 4,
                      },
                    ]}
                  >
                    <View style={styles.placeItemLeft}>
                      <Text
                        style={[
                          styles.placeName,
                          {
                            color: colors.text,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.base,
                          },
                        ]}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          styles.placeSubtext,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.regular,
                            fontSize: typography.sizes.xs,
                            marginTop: 2,
                          },
                        ]}
                      >
                        {typeLabel}
                        {distanceStr ? ` • ${distanceStr}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                );
              }}
            />
          ) : (
            <View style={[styles.emptyContainer, { padding: spacing.lg }]}>
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    textAlign: 'center',
                  },
                ]}
              >
                {strings.posts.place.noPlacesFound}
              </Text>
              <Text
                style={[
                  styles.hintNotice,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    textAlign: 'center',
                    marginTop: spacing.xs,
                  },
                ]}
              >
                {strings.posts.place.cantFindPlaceHint}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Saved Places Shortcut list (shown when search query is empty) */}
      {!debouncedQuery && (
        <View style={{ marginTop: spacing.lg }}>
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.posts.place.savedPlaces}
          </Text>

          {isFavLoading ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: spacing.sm }} />
          ) : savedPlaces.length > 0 ? (
            <FlatList
              data={savedPlaces}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => {
                const typeLabel =
                  item.place_type in PLACE_TYPE_LABELS
                    ? PLACE_TYPE_LABELS[item.place_type]
                    : item.place_type;
                const distanceStr = formatDistance(item.distance_m);

                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleSelect(item)}
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    style={[
                      styles.placeItem,
                      {
                        borderBottomColor: colors.border,
                        paddingVertical: spacing.sm + 4,
                      },
                    ]}
                  >
                    <View style={styles.placeItemLeft}>
                      <Text
                        style={[
                          styles.placeName,
                          {
                            color: colors.text,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.base,
                          },
                        ]}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          styles.placeSubtext,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.regular,
                            fontSize: typography.sizes.xs,
                            marginTop: 2,
                          },
                        ]}
                      >
                        {typeLabel}
                        {distanceStr ? ` • ${distanceStr}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                );
              }}
            />
          ) : (
            <Text
              style={[
                styles.hintNotice,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: spacing.xs,
                },
              ]}
            >
              {strings.posts.place.cantFindPlaceHint}
            </Text>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
  },
  selectedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedTitle: {},
  selectedType: {},
  changeButton: {},
  changeButtonText: {},
  sectionTitle: {},
  placeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  placeItemLeft: {
    flex: 1,
  },
  placeName: {},
  placeSubtext: {},
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  hintNotice: {},
});

