import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_MAP_CENTER, PLACE_TYPE_LABELS, PRICE_TIER_LABELS, strings } from '@/config';
import { useMyFavourites } from '@/features/favourites/hooks';
import { searchPlaces } from '@/features/map/api';
import { useUserLocation } from '@/features/map/hooks';
import { useMyRestriction } from '@/features/moderation';
import { useTheme } from '@/theme';
import { PlaceType, PriceTier } from '@/types/database';
import { useDebouncedValue } from '../hooks/use-share-targets';
import { useCreatePoll } from '../hooks/use-poll';

interface SelectedPlace {
  id: string;
  name: string;
}

interface PlaceSearchResult {
  id: string;
  name: string;
  place_type?: string | null;
  cover_url?: string | null;
  price_tier?: number | null;
  rating_avg?: number | null;
  rating_count?: number | null;
  distance_m?: number | null;
}

interface StartVoteSheetProps {
  visible: boolean;
  conversationId: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const DURATION_OPTIONS = [
  { label: strings.chat.duration1h, minutes: 60 },
  { label: strings.chat.duration3h, minutes: 180 },
  { label: strings.chat.duration6h, minutes: 360 },
  { label: strings.chat.duration12h, minutes: 720 },
  { label: strings.chat.duration24h, minutes: 1440 },
];

export const StartVoteSheet = memo(function StartVoteSheet({
  visible,
  conversationId,
  onClose,
  onSuccess,
}: StartVoteSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { colors, radius, spacing, typography } = useTheme();
  const { isRestricted, checkRestrictedAction } = useMyRestriction();

  const slideAnim = useRef(new Animated.Value(600)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Form states
  const [title, setTitle] = useState('');
  const [selectedPlaces, setSelectedPlaces] = useState<SelectedPlace[]>([]);
  const [durationMinutes, setDurationMinutes] = useState(360); // 6 hours default
  const [searchQuery, setSearchQuery] = useState('');

  // Location for search
  const userLoc = useUserLocation();
  const userCoords = userLoc.coords;
  const lat = userCoords?.lat ?? DEFAULT_MAP_CENTER.latitude;
  const lng = userCoords?.lng ?? DEFAULT_MAP_CENTER.longitude;

  // Search places query & states
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchRetryKey, setSearchRetryKey] = useState(0);

  // Saved places shortcut
  const { favourites = [] } = useMyFavourites(null as unknown as 'want_to_visit');

  const createPollMutation = useCreatePoll(conversationId);

  // Explicit sheet height (85% of window height, capped safely for small phones)
  const sheetHeight = Math.max(
    420,
    Math.min(Math.round(windowHeight * 0.85), windowHeight - Math.max(insets.top, 20) - 16)
  );

  // Reset when opened
  useEffect(() => {
    if (visible) {
      setTitle('');
      setSelectedPlaces([]);
      setDurationMinutes(360);
      setSearchQuery('');
      setSearchResults([]);
      setSearchError(null);

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 600,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, slideAnim]);

  // Execute search (load places near user as soon as sheet opens, or typed query)
  useEffect(() => {
    if (!visible) return;

    let isCancelled = false;

    async function doSearch() {
      setIsSearching(true);
      setSearchError(null);

      try {
        const places = await searchPlaces({
          q: debouncedSearch || undefined,
          lat,
          lng,
          radiusM: 50000, // 50 km radius
          pageSize: 30,
        });

        if (__DEV__) {
          console.warn('[StartVoteSheet] search', {
            lat,
            lng,
            radiusM: 50000,
            query: debouncedSearch || '(empty - near you)',
            count: places.length,
          });
        }

        if (!isCancelled) {
          setSearchResults(
            places.map(p => ({
              id: p.id,
              name: p.name,
              place_type: p.place_type,
              cover_url: p.cover_url,
              price_tier: p.price_tier,
              rating_avg: p.rating_avg,
              rating_count: p.rating_count,
              distance_m: p.distance_m,
            }))
          );
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          const msg =
            err instanceof Error ? err.message : strings.chat.searchPlacesError;
          setSearchError(msg);
          setSearchResults([]);
        }
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }

    void doSearch();

    return () => {
      isCancelled = true;
    };
  }, [visible, debouncedSearch, lat, lng, searchRetryKey]);

  const handleAddPlace = useCallback((place: SelectedPlace) => {
    setSelectedPlaces(prev => {
      if (prev.some(p => p.id === place.id)) {
        return prev;
      }
      if (prev.length >= 5) {
        Alert.alert(strings.common.error, strings.chat.maxPlacesNotice);
        return prev;
      }
      return [...prev, place];
    });
  }, []);

  const handleRemovePlace = useCallback((placeId: string) => {
    setSelectedPlaces(prev => prev.filter(p => p.id !== placeId));
  }, []);

  const handleStartVote = async () => {
    if (checkRestrictedAction()) return;
    if (selectedPlaces.length < 2) {
      Alert.alert(strings.common.error, strings.chat.minPlacesNotice);
      return;
    }

    try {
      await createPollMutation.mutateAsync({
        title: title.trim() || strings.chat.pollQuestionPlaceholder,
        placeIds: selectedPlaces.map(p => p.id),
        durationMinutes,
      });

      onClose();
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  };

  const selectedPlaceIds = useMemo(
    () => new Set(selectedPlaces.map(p => p.id)),
    [selectedPlaces]
  );

  // Render Item for Place Row - Full row is pressable (>= 44pt hit area)
  const renderPlaceItem = useCallback(
    ({ item }: { item: PlaceSearchResult }) => {
      const isSelected = selectedPlaceIds.has(item.id);

      const typeLabel = item.place_type
        ? PLACE_TYPE_LABELS[item.place_type as PlaceType] || item.place_type
        : null;

      const priceLabel =
        item.price_tier != null
          ? PRICE_TIER_LABELS[item.price_tier as PriceTier] || null
          : null;

      let ratingLabel: string | null = null;
      if (item.rating_avg != null && item.rating_count != null) {
        if (item.rating_count > 0) {
          ratingLabel = `★ ${item.rating_avg.toFixed(1)}`;
        } else {
          ratingLabel = strings.craves?.newRating || 'New';
        }
      }

      let distanceLabel: string | null = null;
      if (item.distance_m != null) {
        if (item.distance_m < 1000) {
          distanceLabel = `${Math.round(item.distance_m)} m`;
        } else {
          distanceLabel = `${(item.distance_m / 1000).toFixed(1)} km`;
        }
      }

      const metaParts = [typeLabel, priceLabel, ratingLabel, distanceLabel].filter(
        Boolean
      );
      const metaText = metaParts.join(' · ');

      return (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            if (isSelected) {
              handleRemovePlace(item.id);
            } else {
              handleAddPlace({ id: item.id, name: item.name });
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${metaText || ''}, ${
            isSelected ? strings.chat.addedPlace : strings.chat.addPlace
          }`}
          style={[
            styles.placeItemRow,
            {
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm + 2,
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
              backgroundColor: isSelected ? colors.primaryMuted : 'transparent',
            },
          ]}
        >
          {item.cover_url ? (
            <Image
              source={{ uri: item.cover_url }}
              style={[styles.placeThumb, { borderRadius: radius.sm }]}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.placeThumbPlaceholder,
                {
                  borderRadius: radius.sm,
                  backgroundColor: colors.surfaceSubtle,
                },
              ]}
            >
              <Ionicons name="restaurant" size={16} color={colors.textMuted} />
            </View>
          )}

          <View style={styles.placeTextCol}>
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {item.name}
            </Text>
            {Boolean(metaText) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.placeMeta,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  },
                ]}
              >
                {metaText}
              </Text>
            )}
          </View>

          <View
            style={[
              styles.addBtn,
              {
                backgroundColor: isSelected
                  ? colors.primary
                  : colors.surfaceSubtle,
                borderColor: isSelected ? colors.primary : colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: 5,
              },
            ]}
          >
            {isSelected ? (
              <Ionicons
                name="checkmark"
                size={14}
                color="#FFFFFF"
                style={{ marginRight: 2 }}
              />
            ) : (
              <Ionicons
                name="add"
                size={14}
                color={colors.primary}
                style={{ marginRight: 2 }}
              />
            )}
            <Text
              style={[
                styles.addBtnText,
                {
                  color: isSelected ? '#FFFFFF' : colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {isSelected ? strings.chat.addedPlace : strings.chat.addPlace}
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [
      selectedPlaceIds,
      colors,
      radius,
      spacing,
      typography,
      handleAddPlace,
      handleRemovePlace,
    ]
  );

  // Header of FlatList: Title Input, Chips, Saved Places, Search Input
  const renderListHeader = useMemo(() => {
    return (
      <View style={styles.sheetHeaderContent}>
        {/* Question / Title input */}
        <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
          <Text
            style={[
              styles.sectionLabel,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.chat.pollQuestionLabel}
          </Text>
          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                borderColor: colors.border,
                borderWidth: 1,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={80}
              placeholder={strings.chat.pollQuestionPlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  paddingVertical: Platform.OS === 'ios' ? spacing.sm : spacing.xs,
                },
              ]}
            />
          </View>
        </View>

        {/* Selected Places Chips */}
        <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md }}>
          <View style={styles.selectedPlacesHeader}>
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.chat.placesSectionTitle} ({selectedPlaces.length}/5)
            </Text>
            <Text
              style={[
                styles.minPlacesHint,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.chat.minPlacesNotice}
            </Text>
          </View>

          {selectedPlaces.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.chipsContainer, { marginTop: spacing.xs }]}
            >
              {selectedPlaces.map(p => (
                <View
                  key={`chip-${p.id}`}
                  style={[
                    styles.placeChip,
                    {
                      backgroundColor: colors.primaryMuted,
                      borderColor: colors.primary,
                      borderRadius: radius.full,
                      paddingLeft: spacing.sm + 2,
                      paddingRight: spacing.xs,
                      paddingVertical: 4,
                      marginRight: spacing.xs,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.chipText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                        maxWidth: 120,
                      },
                    ]}
                  >
                    {p.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleRemovePlace(p.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${strings.chat.removePlace} ${p.name}`}
                    style={styles.chipRemoveBtn}
                  >
                    <Ionicons name="close-circle" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          ) : (
            <Text
              style={[
                styles.emptyChipsHint,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 4,
                },
              ]}
            >
              {strings.chat.minPlacesNotice}
            </Text>
          )}
        </View>

        {/* Saved Places Shortcut */}
        {favourites.length > 0 && (
          <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md }}>
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs - 1,
                  textTransform: 'uppercase',
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.chat.savedPlaces}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.savedPlacesRow}
            >
              {favourites.map(f => {
                const isSelected = selectedPlaceIds.has(f.id);
                return (
                  <TouchableOpacity
                    key={`fav-${f.id}`}
                    activeOpacity={0.7}
                    onPress={() => {
                      if (isSelected) {
                        handleRemovePlace(f.id);
                      } else {
                        handleAddPlace({ id: f.id, name: f.name });
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${f.name}, saved place`}
                    style={[
                      styles.savedPlaceBtn,
                      {
                        backgroundColor: isSelected
                          ? colors.primaryMuted
                          : colors.surfaceSubtle,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.sm + 2,
                        paddingVertical: 5,
                        marginRight: spacing.xs,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark' : 'bookmark'}
                      size={12}
                      color={isSelected ? colors.primary : colors.textMuted}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      numberOfLines={1}
                      style={{
                        color: isSelected ? colors.primary : colors.text,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.xs,
                        maxWidth: 130,
                      }}
                    >
                      {f.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Search Input Box */}
        <View
          style={{
            paddingHorizontal: spacing.md,
            paddingTop: spacing.md,
            paddingBottom: spacing.sm,
          }}
        >
          <View
            style={[
              styles.searchInputWrapper,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Ionicons
              name="search"
              size={16}
              color={colors.textMuted}
              style={{ marginRight: spacing.xs }}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={strings.chat.placesSearchPlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.searchInput,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  paddingVertical: Platform.OS === 'ios' ? spacing.sm : spacing.xs,
                },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {Boolean(searchQuery) && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                accessibilityRole="button"
                accessibilityLabel={strings.common.clear}
              >
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Section title for Places List */}
        <View style={{ paddingHorizontal: spacing.md, paddingBottom: 4 }}>
          <Text
            style={[
              styles.sectionLabel,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs - 1,
                textTransform: 'uppercase',
              },
            ]}
          >
            {debouncedSearch
              ? strings.common?.results || 'Results'
              : strings.chat.placesNearYou || 'Places near you'}
          </Text>
        </View>
      </View>
    );
  }, [
    colors,
    radius,
    spacing,
    typography,
    title,
    selectedPlaces,
    favourites,
    selectedPlaceIds,
    searchQuery,
    debouncedSearch,
    handleAddPlace,
    handleRemovePlace,
  ]);

  // Loading skeleton rows
  const renderLoadingSkeletons = () => (
    <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
      {[1, 2, 3, 4].map(idx => (
        <View
          key={`skeleton-${idx}`}
          style={[
            styles.skeletonRow,
            {
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
              paddingVertical: spacing.sm + 4,
            },
          ]}
        >
          <View
            style={[
              styles.placeThumbPlaceholder,
              {
                borderRadius: radius.sm,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
          />
          <View style={styles.placeTextCol}>
            <View
              style={[
                styles.skeletonLine,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  width: '60%',
                  height: 14,
                  marginBottom: 6,
                },
              ]}
            />
            <View
              style={[
                styles.skeletonLine,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  width: '40%',
                  height: 10,
                },
              ]}
            />
          </View>
          <View
            style={[
              styles.skeletonBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                width: 60,
                height: 26,
              },
            ]}
          />
        </View>
      ))}
    </View>
  );

  // Empty or Error State
  const renderEmptyComponent = () => {
    if (isSearching) {
      return renderLoadingSkeletons();
    }

    if (searchError) {
      return (
        <View style={[styles.centeredState, { padding: spacing.xl }]}>
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.danger}
            style={{ marginBottom: spacing.xs }}
          />
          <Text
            style={[
              styles.errorStateText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginBottom: spacing.sm,
              },
            ]}
          >
            {searchError}
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setSearchRetryKey(k => k + 1)}
            accessibilityRole="button"
            accessibilityLabel={strings.common.retry}
            style={[
              styles.retryBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: 6,
              },
            ]}
          >
            <Text
              style={[
                styles.retryBtnText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={[styles.centeredState, { padding: spacing.xl }]}>
        <Ionicons
          name="search-outline"
          size={32}
          color={colors.textMuted}
          style={{ marginBottom: spacing.xs }}
        />
        <Text
          style={[
            styles.emptyResultsText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
            },
          ]}
        >
          {strings.chat.noPlacesFound}
        </Text>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={[
            styles.backdrop,
            {
              backgroundColor: colors.scrim,
              opacity: fadeAnim,
            },
          ]}
        />
      </TouchableWithoutFeedback>

      <KeyboardAvoidingView
        style={styles.sheetContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheetContent,
            {
              height: sheetHeight,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* 1. Fixed Header */}
          <View
            style={[
              styles.sheetTopHeader,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Text
              style={[
                styles.sheetTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.chat.startVoteHeader}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={strings.common.close}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* 2. Body with flex: 1 and minHeight: 0 containing the single FlatList */}
          <View style={styles.sheetBody}>
            <FlatList
              style={styles.placesList}
              data={searchResults}
              renderItem={renderPlaceItem}
              keyExtractor={item => item.id}
              ListHeaderComponent={renderListHeader}
              ListEmptyComponent={renderEmptyComponent}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingBottom: spacing.lg,
              }}
            />
          </View>

          {/* 3. Fixed Footer with Duration Chips and Start Vote Action */}
          <View
            style={[
              styles.fixedFooter,
              {
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
                backgroundColor: colors.surface,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.xs + 2,
                paddingBottom: Math.max(insets.bottom, spacing.sm),
              },
            ]}
          >
            {/* Closes in Duration row */}
            <View style={styles.durationRowWrapper}>
              <Text
                style={[
                  styles.durationLabel,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                    marginRight: spacing.sm,
                  },
                ]}
              >
                {strings.chat.closesInLabel}:
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.durationChipsRow}
              >
                {DURATION_OPTIONS.map(opt => {
                  const isChosen = durationMinutes === opt.minutes;
                  return (
                    <TouchableOpacity
                      key={`dur-${opt.minutes}`}
                      activeOpacity={0.7}
                      onPress={() => setDurationMinutes(opt.minutes)}
                      accessibilityRole="button"
                      accessibilityLabel={`${strings.chat.closesInLabel} ${opt.label}`}
                      style={[
                        styles.durationChip,
                        {
                          backgroundColor: isChosen
                            ? colors.primary
                            : colors.surfaceSubtle,
                          borderColor: isChosen ? colors.primary : colors.border,
                          borderRadius: radius.full,
                          paddingHorizontal: spacing.sm + 2,
                          paddingVertical: 4,
                          marginRight: spacing.xs,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.durationChipText,
                          {
                            color: isChosen ? '#FFFFFF' : colors.text,
                            fontFamily: isChosen
                              ? typography.fontFamily.bold
                              : typography.fontFamily.medium,
                            fontSize: typography.sizes.xs - 1,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Start Vote Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleStartVote}
              disabled={
                selectedPlaces.length < 2 || createPollMutation.isPending
              }
              accessibilityRole="button"
              accessibilityLabel={strings.chat.startVoteAction}
              accessibilityState={{
                disabled: selectedPlaces.length < 2 || createPollMutation.isPending,
              }}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor:
                    selectedPlaces.length < 2 || createPollMutation.isPending || isRestricted
                      ? colors.surfaceSubtle
                      : colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 2,
                  marginTop: spacing.xs + 2,
                  opacity: isRestricted ? 0.4 : 1,
                },
              ]}
            >
              {createPollMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.primaryBtnText,
                    {
                      color:
                        selectedPlaces.length < 2 ? colors.textMuted : '#FFFFFF',
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {createPollMutation.isPending
                    ? strings.chat.startingVote
                    : `${strings.chat.startVoteAction} (${selectedPlaces.length}/5)`}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContent: {
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  sheetTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {},
  closeBtn: {
    padding: 4,
  },
  sheetBody: {
    flex: 1,
    minHeight: 0,
  },
  placesList: {
    flex: 1,
  },
  sheetHeaderContent: {},
  sectionLabel: {},
  emptyChipsHint: {},
  inputWrapper: {},
  textInput: {},
  selectedPlacesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  minPlacesHint: {},
  chipsContainer: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  placeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  chipText: {},
  chipRemoveBtn: {
    marginLeft: 4,
  },
  savedPlacesRow: {
    paddingVertical: 2,
  },
  savedPlaceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
  },
  placeItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeThumb: {
    width: 38,
    height: 38,
  },
  placeThumbPlaceholder: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeTextCol: {
    flex: 1,
    marginLeft: 10,
    marginRight: 8,
  },
  placeName: {},
  placeMeta: {},
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  addBtnText: {},
  centeredState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorStateText: {},
  retryBtn: {
    borderWidth: 1,
  },
  retryBtnText: {},
  emptyResultsText: {},
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonLine: {},
  skeletonBtn: {},
  fixedFooter: {},
  durationRowWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationLabel: {},
  durationChipsRow: {
    paddingVertical: 2,
  },
  durationChip: {
    borderWidth: 1,
  },
  durationChipText: {},
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {},
});
