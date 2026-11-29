import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { PlaceInsightsTab } from '@/features/insights';
import {
  DietTypeChips,
  PriceTierChips,
} from '@/features/places/components/optional-chips';
import { PlaceTypeChips } from '@/features/places/components/place-type-chips';
import { RatingStars } from '@/features/places/components/rating-stars';
import { usePlaceDetails } from '@/features/places/hooks/use-place-details';
import { usePlaceDishes } from '@/features/places/hooks/use-place-dishes';
import { usePlaceReviews } from '@/features/places/hooks/use-place-reviews';
import {
  pickImages,
  takePhoto,
  uploadPlaceCover,
} from '@/lib/media';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import {
  DietType,
  GetPlaceReviewsResult,
  PlaceDishWithDetails,
  PlaceTimings,
  PlaceType,
  PriceTier,
} from '@/types/database';
import {
  useOwnerDeleteReply,
  useOwnerRemoveDish,
  useOwnerReplyToReview,
  useOwnerSaveDish,
  useUpdateMyPlace,
} from '../hooks';
import { ManagePlaceTab, UpdateMyPlaceParams } from '../types';
import { AddDishSheet } from './add-dish-sheet';
import { DishRow } from './dish-row';
import { HoursEditor } from './hours-editor';
import { OwnerHeader } from './owner-header';
import { ReplySheet } from './reply-sheet';

export interface ManagePlaceScreenProps {
  placeId: string;
  initialTab?: ManagePlaceTab;
}

export const ManagePlaceScreen = memo(function ManagePlaceScreen({
  placeId,
  initialTab = 'details',
}: ManagePlaceScreenProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();

  const [activeTab, setActiveTab] = useState<ManagePlaceTab>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Place Details Query
  const {
    data: place,
    isLoading: isPlaceLoading,
    isError: isPlaceError,
    refetch: refetchPlace,
    isRefetching: isPlaceRefetching,
  } = usePlaceDetails(placeId);

  const hasTimings = Boolean(
    place?.timings &&
      place.timings.days &&
      place.timings.days.length > 0 &&
      place.timings.open &&
      place.timings.close
  );

  // Dishes Query
  const {
    data: dishes = [],
    isLoading: isDishesLoading,
    refetch: refetchDishes,
  } = usePlaceDishes(placeId);

  // Reviews Query
  const {
    reviews = [],
    isLoading: isReviewsLoading,
    refetch: refetchReviews,
  } = usePlaceReviews(placeId);

  // Mutations
  const updatePlaceMutation = useUpdateMyPlace();
  const saveDishMutation = useOwnerSaveDish();
  const removeDishMutation = useOwnerRemoveDish();
  const replyMutation = useOwnerReplyToReview();
  const deleteReplyMutation = useOwnerDeleteReply();

  // Local Details Form State
  const [name, setName] = useState('');
  const [placeType, setPlaceType] = useState<PlaceType>('restaurant');
  const [priceTier, setPriceTier] = useState<PriceTier | null>(null);
  const [dietType, setDietType] = useState<DietType | null>(null);
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Dish Sheet State
  const [showAddDish, setShowAddDish] = useState(false);
  const [deletingDishId, setDeletingDishId] = useState<string | null>(null);

  // Reply Sheet State
  const [selectedReviewForReply, setSelectedReviewForReply] =
    useState<GetPlaceReviewsResult | null>(null);
  const [initialReplyText, setInitialReplyText] = useState<string | null>(null);

  // Populate form with fetched data once loaded
  useEffect(() => {
    if (place) {
      setName(place.name || '');
      setPlaceType(place.place_type);
      setPriceTier(place.price_tier);
      setDietType(place.diet_type);
      setAddress(place.address || '');
      setDescription(place.description || '');
      setCoverUrl(place.cover_url);
    }
  }, [place]);

  // Check if Details form is dirty
  const isDetailsDirty = useMemo(() => {
    if (!place) return false;
    if (name.trim() !== (place.name || '').trim()) return true;
    if (placeType !== place.place_type) return true;
    if (priceTier !== place.price_tier) return true;
    if (dietType !== place.diet_type) return true;
    if (address.trim() !== (place.address || '').trim()) return true;
    if (description.trim() !== (place.description || '').trim()) return true;
    if (coverUrl !== place.cover_url) return true;
    return false;
  }, [place, name, placeType, priceTier, dietType, address, description, coverUrl]);

  const refreshPlace = useRefreshHandler(refetchPlace);
  const refreshDishes = useRefreshHandler(refetchDishes);
  const refreshReviews = useRefreshHandler(refetchReviews);

  // Combined refresh handler
  const handleRefresh = useCallback(async () => {
    await Promise.all([refreshPlace(), refreshDishes(), refreshReviews()]);
  }, [refreshPlace, refreshDishes, refreshReviews]);

  // Handle Cover Photo Picker
  const handlePickPhoto = async () => {
    if (!user) return;
    try {
      const uris = await pickImages(1);
      if (uris.length > 0) {
        setIsUploadingPhoto(true);
        const uploadedUrl = await uploadPlaceCover(uris[0], user.id);
        setCoverUrl(uploadedUrl);
      }
    } catch (err: unknown) {
      Alert.alert(
        strings.common.error,
        err instanceof Error ? err.message : strings.addPlace.errors.photoUploadFailed
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleTakePhoto = async () => {
    if (!user) return;
    try {
      const uri = await takePhoto();
      if (uri) {
        setIsUploadingPhoto(true);
        const uploadedUrl = await uploadPlaceCover(uri, user.id);
        setCoverUrl(uploadedUrl);
      }
    } catch (err: unknown) {
      Alert.alert(
        strings.common.error,
        err instanceof Error ? err.message : strings.addPlace.errors.photoUploadFailed
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handlePhotoOptions = () => {
    Alert.alert(
      strings.owner.manage.details.coverPhotoLabel,
      undefined,
      [
        { text: strings.owner.manage.details.chooseLibrary, onPress: handlePickPhoto },
        { text: strings.owner.manage.details.takePhoto, onPress: handleTakePhoto },
        ...(coverUrl
          ? [
              {
                text: strings.addPlace.step3.removePhoto,
                style: 'destructive' as const,
                onPress: () => setCoverUrl(null),
              },
            ]
          : []),
        { text: strings.common.cancel, style: 'cancel' },
      ]
    );
  };

  // Details Save Handler
  const handleSaveDetails = async () => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setFormError(strings.owner.manage.errors.nameLength);
      return;
    }
    setFormError(null);
    setFormSuccess(null);

    const updates: UpdateMyPlaceParams = {
      name: trimmedName,
      place_type: placeType,
      price_tier: priceTier,
      diet_type: dietType,
      address: address.trim() || null,
      description: description.trim() || null,
      cover_url: coverUrl,
    };

    try {
      await updatePlaceMutation.mutateAsync({
        placeId,
        updates,
        oldCoverUrl: place?.cover_url,
      });
      setFormSuccess(strings.owner.manage.details.saveSuccess);
      setTimeout(() => setFormSuccess(null), 3500);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : strings.owner.manage.errors.generic);
    }
  };

  // Hours Save Handler
  const handleSaveTimings = useCallback(
    async (timings: PlaceTimings) => {
      try {
        await updatePlaceMutation.mutateAsync({
          placeId,
          updates: { timings },
        });
        Alert.alert(strings.common.ok, strings.owner.manage.hours.saveSuccess);
      } catch (err: unknown) {
        Alert.alert(
          strings.common.error,
          err instanceof Error ? err.message : strings.owner.manage.errors.generic
        );
      }
    },
    [placeId, updatePlaceMutation]
  );

  // Dish Operations
  const handleAddDish = async ({
    dishName,
    priceTier: tier,
    isPopular,
  }: {
    dishName: string;
    priceTier: PriceTier | null;
    isPopular: boolean;
  }) => {
    await saveDishMutation.mutateAsync({
      p_place_id: placeId,
      p_dish_name: dishName,
      p_price_tier: tier,
      p_is_popular: isPopular,
    });
  };

  const handleDeleteDish = async (dishId: string) => {
    setDeletingDishId(dishId);
    try {
      await removeDishMutation.mutateAsync({
        p_place_id: placeId,
        p_dish_id: dishId,
      });
    } catch (err: unknown) {
      Alert.alert(
        strings.common.error,
        err instanceof Error ? err.message : strings.owner.manage.errors.generic
      );
    } finally {
      setDeletingDishId(null);
    }
  };

  // Review Operations
  const handleOpenReplySheet = (review: GetPlaceReviewsResult) => {
    setSelectedReviewForReply(review);
    setInitialReplyText(review.reply_body);
  };

  const handlePostReply = async (reviewId: string, replyText: string) => {
    await replyMutation.mutateAsync({
      placeId,
      params: {
        p_review_id: reviewId,
        p_body: replyText,
      },
    });
  };

  const handleDeleteReply = (review: GetPlaceReviewsResult) => {
    Alert.alert(
      strings.owner.manage.reviews.deleteReplyConfirmTitle,
      strings.owner.manage.reviews.deleteReplyConfirmMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.owner.manage.reviews.deleteReplyAction,
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteReplyMutation.mutateAsync({
                placeId,
                params: {
                  p_review_id: review.id,
                },
              });
            } catch (err: unknown) {
              Alert.alert(
                strings.common.error,
                err instanceof Error ? err.message : strings.owner.manage.errors.generic
              );
            }
          },
        },
      ]
    );
  };

  // Sorted reviews: unreplied first
  const sortedReviews = useMemo(() => {
    return [...reviews].sort((a, b) => {
      const aReplied = Boolean(a.reply_body && a.reply_body.trim().length > 0);
      const bReplied = Boolean(b.reply_body && b.reply_body.trim().length > 0);
      if (!aReplied && bReplied) return -1;
      if (aReplied && !bReplied) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [reviews]);

  // Loading Skeleton / Spinner
  if (isPlaceLoading && !place) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <OwnerHeader
          title={strings.owner.manage.title}
          onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/owner' as Href))}
        />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text
            style={[
              styles.loadingText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                marginTop: spacing.md,
              },
            ]}
          >
            {strings.place.loading}
          </Text>
        </View>
      </View>
    );
  }

  // Error State or Non-owner State
  if (isPlaceError || (place && !place.is_mine)) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <OwnerHeader
          title={strings.owner.manage.title}
          onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/owner' as Href))}
        />
        <View style={[styles.centerContainer, { padding: spacing.xl }]}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
          />
          <Text
            style={[
              styles.errorTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.lg,
                marginTop: spacing.md,
                textAlign: 'center',
              },
            ]}
          >
            {place && !place.is_mine
              ? strings.owner.manage.errors.notOwner
              : strings.place.errorLoading}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              place && !place.is_mine
                ? router.canGoBack()
                  ? router.back()
                  : router.replace('/owner' as Href)
                : refetchPlace()
            }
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
              {place && !place.is_mine ? strings.common.close : strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const TABS: { id: ManagePlaceTab; label: string }[] = [
    { id: 'details', label: strings.owner.manage.tabs.details },
    { id: 'hours', label: strings.owner.manage.tabs.hours },
    { id: 'dishes', label: strings.owner.manage.tabs.dishes },
    { id: 'reviews', label: strings.owner.manage.tabs.reviews },
    { id: 'insights', label: strings.owner.manage.tabs.insights },
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <OwnerHeader
        title={place?.name || strings.owner.manage.title}
        onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/owner' as Href))}
      />

      {/* Tab Segmented Bar */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarScroll}
        >
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.7}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tabItem,
                  {
                    borderBottomColor: isActive ? colors.primary : 'transparent',
                    borderBottomWidth: 2,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm + 4,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabItemText,
                    {
                      color: isActive ? colors.primary : colors.textMuted,
                      fontFamily: isActive
                        ? typography.fontFamily.semiBold
                        : typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Tab Content */}
      {activeTab === 'insights' ? (
        <PlaceInsightsTab placeId={placeId} placeName={place?.name ?? ''} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.contentContainer, { padding: spacing.lg }]}
          refreshControl={
            <RefreshControl
              refreshing={isPlaceRefetching}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
        {/* Post Today's Special Action */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push(`/story/create?placeId=${placeId}` as Href)}
          accessibilityRole="button"
          accessibilityLabel={strings.stories.owner.postTodaysSpecial}
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.primary,
            borderWidth: 1.5,
            borderRadius: radius.md,
            paddingVertical: spacing.sm + 4,
            paddingHorizontal: spacing.md,
            marginBottom: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name="sparkles"
            size={18}
            color={colors.primary}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={{
              color: colors.primary,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
            }}
          >
            {strings.stories.owner.postTodaysSpecial}
          </Text>
        </TouchableOpacity>
        {!hasTimings && activeTab !== 'hours' && (
          <View
            style={{
              backgroundColor: colors.primaryMuted,
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.md,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                }}
              >
                {strings.owner.manage.hours.missingHoursBanner}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveTab('hours')}
              accessibilityRole="button"
              accessibilityLabel={strings.owner.myPlaces.addHoursButton}
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              }}
            >
              <Text
                style={{
                  color: colors.surface,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.owner.myPlaces.addHoursButton}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {/* ================= DETAILS TAB ================= */}
        {activeTab === 'details' && (
          <View style={styles.tabContent}>
            {/* Public Note */}
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={18}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.noticeText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: spacing.xs + 2,
                    flex: 1,
                  },
                ]}
              >
                {strings.owner.manage.details.publicNote}
              </Text>
            </View>

            {/* Cover Photo */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.fieldLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {strings.owner.manage.details.coverPhotoLabel}
              </Text>

              <View
                style={[
                  styles.coverContainer,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                {coverUrl ? (
                  <Image
                    source={{ uri: coverUrl }}
                    style={styles.coverImage}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.noCoverBox}>
                    <MaterialCommunityIcons
                      name="image-outline"
                      size={40}
                      color={colors.textMuted}
                    />
                  </View>
                )}

                {/* Change photo button */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handlePhotoOptions}
                  disabled={isUploadingPhoto}
                  style={[
                    styles.changePhotoButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs + 2,
                    },
                  ]}
                >
                  {isUploadingPhoto ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <MaterialCommunityIcons
                        name="camera-outline"
                        size={16}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          styles.changePhotoText,
                          {
                            color: colors.primary,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.xs,
                            marginLeft: 4,
                          },
                        ]}
                      >
                        {strings.owner.manage.details.changePhoto}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Place Name */}
            <View style={{ marginBottom: spacing.lg }}>
              <View style={styles.labelCountRow}>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.details.nameLabel}
                </Text>
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color:
                        name.trim().length > 80
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {name.trim().length}/80
                </Text>
              </View>

              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={strings.owner.manage.details.namePlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={80}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm + 2,
                    marginTop: spacing.xs,
                  },
                ]}
              />
            </View>

            {/* Category / Type Chips */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.fieldLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {strings.owner.manage.details.typeLabel}
              </Text>
              <PlaceTypeChips selected={placeType} onSelect={setPlaceType} />
            </View>

            {/* Price Tier */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.fieldLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {strings.owner.manage.details.priceLabel}
              </Text>
              <PriceTierChips selected={priceTier} onSelect={setPriceTier} />
            </View>

            {/* Dietary Preference */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.fieldLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {strings.owner.manage.details.dietLabel}
              </Text>
              <DietTypeChips selected={dietType} onSelect={setDietType} />
            </View>

            {/* Address */}
            <View style={{ marginBottom: spacing.lg }}>
              <View style={styles.labelCountRow}>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.details.addressLabel}
                </Text>
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color:
                        address.trim().length > 200
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {address.trim().length}/200
                </Text>
              </View>

              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder={strings.owner.manage.details.addressPlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={200}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm + 2,
                    marginTop: spacing.xs,
                  },
                ]}
              />
            </View>

            {/* Description */}
            <View style={{ marginBottom: spacing.lg }}>
              <View style={styles.labelCountRow}>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.details.descLabel}
                </Text>
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color:
                        description.trim().length > 300
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {description.trim().length}/300
                </Text>
              </View>

              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder={strings.owner.manage.details.descPlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={300}
                multiline
                numberOfLines={3}
                style={[
                  styles.multilineInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    padding: spacing.md,
                    marginTop: spacing.xs,
                  },
                ]}
              />
            </View>

            {/* Error & Success Feedback */}
            {formError ? (
              <Text
                style={[
                  styles.feedbackError,
                  {
                    color: colors.danger,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                {formError}
              </Text>
            ) : null}

            {formSuccess ? (
              <Text
                style={[
                  styles.feedbackSuccess,
                  {
                    color: colors.success,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                {formSuccess}
              </Text>
            ) : null}

            {/* Save Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSaveDetails}
              disabled={!isDetailsDirty || updatePlaceMutation.isPending}
              style={[
                styles.saveButton,
                {
                  backgroundColor:
                    isDetailsDirty && !updatePlaceMutation.isPending
                      ? colors.primary
                      : colors.surfaceSubtle,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  opacity:
                    isDetailsDirty && !updatePlaceMutation.isPending ? 1 : 0.6,
                },
              ]}
            >
              {updatePlaceMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.saveButtonText,
                    {
                      color: isDetailsDirty ? '#FFFFFF' : colors.textMuted,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.owner.manage.details.saveButton}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ================= HOURS TAB ================= */}
        {activeTab === 'hours' && (
          <View style={styles.tabContent}>
            <HoursEditor
              initialTimings={place?.timings}
              onSave={handleSaveTimings}
              isSaving={updatePlaceMutation.isPending}
            />
          </View>
        )}

        {/* ================= DISHES TAB ================= */}
        {activeTab === 'dishes' && (
          <View style={styles.tabContent}>
            {/* Header: Counter & Add Button */}
            <View style={styles.dishesHeaderRow}>
              <View>
                <Text
                  style={[
                    styles.dishesTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.title}
                </Text>
                <Text
                  style={[
                    styles.dishesCounter,
                    {
                      color:
                        dishes.length >= 50
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                      marginTop: 2,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.counter.replace(
                    '{count}',
                    String(dishes.length)
                  )}
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowAddDish(true)}
                disabled={dishes.length >= 50}
                style={[
                  styles.addDishButton,
                  {
                    backgroundColor:
                      dishes.length >= 50
                        ? colors.surfaceSubtle
                        : colors.primary,
                    borderRadius: radius.md,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs + 4,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={18}
                  color={dishes.length >= 50 ? colors.textMuted : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.addDishText,
                    {
                      color:
                        dishes.length >= 50 ? colors.textMuted : '#FFFFFF',
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.xs,
                      marginLeft: 4,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.addDish}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Dishes List */}
            {isDishesLoading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginVertical: spacing.xl }}
              />
            ) : dishes.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.xl,
                    marginTop: spacing.md,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="silverware-fork-knife"
                  size={40}
                  color={colors.textMuted}
                />
                <Text
                  style={[
                    styles.emptyTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                      marginTop: spacing.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.emptyTitle}
                </Text>
                <Text
                  style={[
                    styles.emptySubtitle,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      textAlign: 'center',
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.emptySubtitle}
                </Text>
              </View>
            ) : (
              <View style={{ marginTop: spacing.md }}>
                {dishes.map((dish: PlaceDishWithDetails) => (
                  <DishRow
                    key={dish.dish_id}
                    dish={dish}
                    onDelete={handleDeleteDish}
                    isDeleting={deletingDishId === dish.dish_id}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* ================= REVIEWS TAB ================= */}
        {activeTab === 'reviews' && (
          <View style={styles.tabContent}>
            {/* Unreplied Notice */}
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="comment-question-outline"
                size={18}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.noticeText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: spacing.xs + 2,
                    flex: 1,
                  },
                ]}
              >
                {strings.owner.manage.reviews.unrepliedNotice}
              </Text>
            </View>

            {isReviewsLoading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginVertical: spacing.xl }}
              />
            ) : sortedReviews.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.xl,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="message-text-outline"
                  size={40}
                  color={colors.textMuted}
                />
                <Text
                  style={[
                    styles.emptyTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                      marginTop: spacing.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.reviews.emptyTitle}
                </Text>
                <Text
                  style={[
                    styles.emptySubtitle,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      textAlign: 'center',
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {strings.owner.manage.reviews.emptySubtitle}
                </Text>
              </View>
            ) : (
              <View>
                {sortedReviews.map(review => {
                  const hasReply = Boolean(
                    review.reply_body && review.reply_body.trim().length > 0
                  );

                  return (
                    <View
                      key={review.id}
                      style={[
                        styles.reviewCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: !hasReply
                            ? colors.primary
                            : colors.border,
                          borderWidth: !hasReply ? 1.5 : 1,
                          borderRadius: radius.md,
                          padding: spacing.md,
                          marginBottom: spacing.md,
                        },
                      ]}
                    >
                      {/* Review Top Header */}
                      <View style={styles.reviewHeaderRow}>
                        <View style={styles.reviewerInfo}>
                          <Text
                            style={[
                              styles.reviewerName,
                              {
                                color: colors.text,
                                fontFamily: typography.fontFamily.semiBold,
                                fontSize: typography.sizes.sm,
                              },
                            ]}
                          >
                            @{review.username}
                          </Text>
                          <RatingStars
                            rating={review.rating}
                            size={14}
                          />
                        </View>

                        <Text
                          style={[
                            styles.reviewDate,
                            {
                              color: colors.textMuted,
                              fontFamily: typography.fontFamily.regular,
                              fontSize: typography.sizes.xs,
                            },
                          ]}
                        >
                          {new Date(review.created_at).toLocaleDateString()}
                        </Text>
                      </View>

                      {/* Review Body */}
                      {review.body ? (
                        <Text
                          style={[
                            styles.reviewBodyText,
                            {
                              color: colors.text,
                              fontFamily: typography.fontFamily.regular,
                              fontSize: typography.sizes.xs + 1,
                              marginTop: spacing.xs,
                            },
                          ]}
                        >
                          {review.body}
                        </Text>
                      ) : null}

                      {/* Official Owner Reply Bubble (if exists) */}
                      {hasReply ? (
                        <View
                          style={[
                            styles.replyBubble,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.border,
                              borderRadius: radius.md,
                              padding: spacing.sm + 2,
                              marginTop: spacing.sm,
                            },
                          ]}
                        >
                          <View style={styles.replyHeaderRow}>
                            <View style={styles.replyBadge}>
                              <MaterialCommunityIcons
                                name="check-decagram"
                                size={14}
                                color={colors.primary}
                              />
                              <Text
                                style={[
                                  styles.replyBadgeText,
                                  {
                                    color: colors.primary,
                                    fontFamily: typography.fontFamily.semiBold,
                                    fontSize: 10,
                                    marginLeft: 2,
                                  },
                                ]}
                              >
                                {strings.place.ownerReply}
                              </Text>
                            </View>

                            {/* Edit / Delete Reply Actions */}
                            <View style={styles.replyActionsRow}>
                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleOpenReplySheet(review)}
                                style={{ marginRight: spacing.sm }}
                              >
                                <Text
                                  style={[
                                    styles.actionText,
                                    {
                                      color: colors.primary,
                                      fontFamily:
                                        typography.fontFamily.medium,
                                      fontSize: typography.sizes.xs,
                                    },
                                  ]}
                                >
                                  {strings.owner.manage.reviews.editReplyAction}
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleDeleteReply(review)}
                              >
                                <Text
                                  style={[
                                    styles.actionText,
                                    {
                                      color: colors.danger,
                                      fontFamily:
                                        typography.fontFamily.medium,
                                      fontSize: typography.sizes.xs,
                                    },
                                  ]}
                                >
                                  {
                                    strings.owner.manage.reviews
                                      .deleteReplyAction
                                  }
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>

                          <Text
                            style={[
                              styles.replyText,
                              {
                                color: colors.text,
                                fontFamily: typography.fontFamily.regular,
                                fontSize: typography.sizes.xs,
                                marginTop: spacing.xs,
                              },
                            ]}
                          >
                            {review.reply_body}
                          </Text>
                        </View>
                      ) : (
                        /* Unreplied: Action Button to Reply */
                        <View style={{ marginTop: spacing.sm }}>
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleOpenReplySheet(review)}
                            style={[
                              styles.replyButton,
                              {
                                backgroundColor: colors.primary,
                                borderRadius: radius.sm,
                                paddingVertical: spacing.xs + 2,
                                paddingHorizontal: spacing.md,
                                alignSelf: 'flex-start',
                              },
                            ]}
                          >
                            <MaterialCommunityIcons
                              name="reply"
                              size={14}
                              color="#FFFFFF"
                            />
                            <Text
                              style={[
                                styles.replyButtonText,
                                {
                                  color: '#FFFFFF',
                                  fontFamily: typography.fontFamily.semiBold,
                                  fontSize: typography.sizes.xs,
                                  marginLeft: 4,
                                },
                              ]}
                            >
                              {strings.owner.manage.reviews.replyAction}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
      )}

      {/* Add Dish Sheet */}
      <AddDishSheet
        visible={showAddDish}
        onClose={() => setShowAddDish(false)}
        onSubmit={handleAddDish}
        isSubmitting={saveDishMutation.isPending}
      />

      {/* Reply Sheet */}
      <ReplySheet
        visible={selectedReviewForReply !== null}
        review={selectedReviewForReply}
        initialReplyBody={initialReplyText}
        onClose={() => setSelectedReviewForReply(null)}
        onSubmit={handlePostReply}
        isSubmitting={replyMutation.isPending}
      />
    </KeyboardAvoidingView>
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
  loadingText: {},
  errorTitle: {},
  retryButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {},
  tabBar: {},
  tabBarScroll: {
    flexDirection: 'row',
  },
  tabItem: {},
  tabItemText: {},
  contentContainer: {
    paddingBottom: 40,
  },
  tabContent: {},
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  noticeText: {},
  fieldLabel: {},
  labelCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  charCounter: {},
  coverContainer: {
    height: 180,
    width: '100%',
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  noCoverBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  changePhotoText: {},
  input: {
    borderWidth: 1,
  },
  multilineInput: {
    borderWidth: 1,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  feedbackError: {},
  feedbackSuccess: {},
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 8,
  },
  saveButtonText: {},
  dishesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dishesTitle: {},
  dishesCounter: {},
  addDishButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addDishText: {},
  emptyCard: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptySubtitle: {},
  reviewCard: {},
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  reviewerInfo: {},
  reviewerName: {
    marginBottom: 2,
  },
  reviewDate: {},
  reviewBodyText: {},
  replyBubble: {
    borderWidth: 1,
  },
  replyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  replyBadgeText: {
    textTransform: 'uppercase',
  },
  replyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {},
  replyText: {},
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  replyButtonText: {},
});
