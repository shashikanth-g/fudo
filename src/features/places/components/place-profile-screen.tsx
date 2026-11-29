import { PLACE_TYPE_LABELS, PRICE_TIER_LABELS, strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { SendInChatSheet, useSendInChat } from '@/features/chat';
import { useTrackPlaceEvent } from '@/features/insights';
import {
  FavouriteButton,
  FavouriteSheet,
  useFavouriteMap,
  useRemoveFavourite,
  useSaveFavourite,
} from '@/features/favourites';
import { useOnlineStatus } from '@/features/map/hooks';
import { useMyRestriction } from '@/features/moderation';
import { ReportSheet, ReportTarget } from '@/features/reports';
import { PhotoThumbnail, PhotoViewer, useMyReview } from '@/features/reviews';
import { ShareSheet, useShare } from '@/features/share';
import { PlaceStoryPill } from '@/features/stories';
import { useTheme } from '@/theme';
import {
  FavouriteListType,
  GetPlaceReviewsResult,
  PlaceTimings,
} from '@/types/database';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlaceDetails, usePlaceDishes, usePlaceReviews } from '../hooks';
import { Chip } from './chip';
import { PlaceProfileSkeleton } from './place-profile-skeleton';
import { RatingStars } from './rating-stars';
import { ReviewItem } from './review-item';
import { SectionHeader } from './section-header';

export interface PlaceProfileScreenProps {
  id: string;
}

/**
 * Formats timings exactly as stored in database seed jsonb.
 */
function formatTimings(timings: PlaceTimings | null | undefined): string {
  if (!timings || typeof timings !== 'object') {
    return strings.place.hoursNotAvailable;
  }

  const { open, close, days } = timings;
  if (!open && !close) {
    return strings.place.hoursNotAvailable;
  }

  const timeRange = `${open ?? ''} - ${close ?? ''}`.trim();
  if (!days || !Array.isArray(days) || days.length === 0) {
    return timeRange || strings.place.hoursNotAvailable;
  }

  if (days.length === 1 && days[0]?.toLowerCase() === 'everyday') {
    return `Everyday: ${timeRange}`;
  }

  return `${days.join(', ')}: ${timeRange}`;
}

export function PlaceProfileScreen({ id }: PlaceProfileScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isOnline = useOnlineStatus();
  const { colors, radius, spacing, typography } = useTheme();
  const { checkRestrictedAction } = useMyRestriction();
  const { track } = useTrackPlaceEvent();

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Data fetching
  const {
    data: place,
    isLoading: isLoadingDetails,
    isError: isErrorDetails,
    refetch: refetchDetails,
  } = usePlaceDetails(id);

  // Telemetry: 'view' once when place profile finishes loading (ref guard prevents re-renders; skip for own places)
  const trackedViewPlaceIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (place && place.id && trackedViewPlaceIdRef.current !== place.id) {
      trackedViewPlaceIdRef.current = place.id;
      if (!place.is_mine) {
        track(place.id, 'view');
      }
    }
  }, [place, track]);

  const {
    data: dishes = [],
    refetch: refetchDishes,
  } = usePlaceDishes(id);

  const {
    reviews,
    isLoading: isLoadingReviews,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchReviews,
  } = usePlaceReviews(id);

  const {
    data: myReview,
    refetch: refetchMyReview,
  } = useMyReview(id);

  const { data: profile } = useProfile();
  const canClaimPlace = Boolean(
    place &&
    !place.has_owner &&
    profile?.account_type === 'owner'
  );

  // Photos strip built from loaded reviews (up to 8 unique photos)
  const placePhotos = useMemo(() => {
    const list: string[] = [];
    for (const r of reviews) {
      if (r.media_urls && Array.isArray(r.media_urls)) {
        for (const url of r.media_urls) {
          if (url && !list.includes(url)) {
            list.push(url);
            if (list.length >= 8) return list;
          }
        }
      }
    }
    return list;
  }, [reviews]);

  const [photoViewerVisible, setPhotoViewerVisible] = useState<boolean>(false);
  const [photoViewerIndex, setPhotoViewerIndex] = useState<number>(0);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.allSettled([
      refetchDetails(),
      refetchDishes(),
      refetchReviews(),
      refetchMyReview(),
    ]);
    setIsRefreshing(false);
  }, [refetchDetails, refetchDishes, refetchReviews, refetchMyReview]);

  const handleOpenReview = useCallback(() => {
    if (checkRestrictedAction()) return;
    router.push(`/place/${id}/review`);
  }, [checkRestrictedAction, id, router]);

  const handleNavigate = useCallback(async () => {
    if (!place || place.place_lat == null || place.place_lng == null) {
      Alert.alert(strings.common.error, strings.place.cannotOpenMap);
      return;
    }

    // Telemetry: track 'directions' event (never blocks navigation)
    track(place.id, 'directions');

    const lat = place.place_lat;
    const lng = place.place_lng;
    const appleUrl = `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
    const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    const url = Platform.OS === 'ios' ? appleUrl : googleUrl;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(googleUrl);
      }
    } catch {
      Alert.alert(strings.common.error, strings.place.cannotOpenMap);
    }
  }, [place, track]);

  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const { sharePlace } = useShare();
  const {
    isOpen: isSendInChatOpen,
    target: sendInChatTarget,
    openSendInChat,
    closeSendInChat,
  } = useSendInChat();

  const handleShare = useCallback(() => {
    if (!place) return;
    setIsShareSheetOpen(true);
  }, [place]);

  const handleSendInChatFromShare = useCallback(() => {
    if (!place) return;
    openSendInChat({
      kind: 'place',
      placeId: place.id,
      preview: {
        title: place.name,
        subtitle: place.address ?? undefined,
        thumbnailUrl: place.cover_url,
      },
    });
  }, [place, openSendInChat]);

  const handleNativeShareFromShare = useCallback(() => {
    if (!place) return;
    void sharePlace({ id: place.id, name: place.name });
  }, [place, sharePlace]);

  const [sheetVisible, setSheetVisible] = useState(false);
  const { data: favouriteMap } = useFavouriteMap();
  const saveMutation = useSaveFavourite();
  const removeMutation = useRemoveFavourite();

  const handleSaveSelect = useCallback(
    (listType: FavouriteListType) => {
      if (place) {
        saveMutation.mutate({ placeId: place.id, listType });
      }
    },
    [place, saveMutation]
  );

  const handleSaveRemove = useCallback(() => {
    if (place) {
      removeMutation.mutate(place.id);
    }
  }, [place, removeMutation]);

  const { user } = useSession();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const handleReportPlacePress = useCallback(() => {
    if (!place) return;
    Alert.alert(
      place.name,
      undefined,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reports.reportPlace,
          onPress: () => {
            setReportTarget({
              targetType: 'place',
              targetId: place.id,
            });
            setIsReportOpen(true);
          },
        },
        {
          text: strings.reports.reportWrongInfo,
          onPress: () => {
            setReportTarget({
              targetType: 'place',
              targetId: place.id,
              initialReason: 'wrong_info',
            });
            setIsReportOpen(true);
          },
        },
      ]
    );
  }, [place]);

  const handleReportReview = useCallback((review: GetPlaceReviewsResult) => {
    setReportTarget({
      targetType: 'review',
      targetId: review.id,
      authorId: review.user_id,
      authorUsername: review.username,
    });
    setIsReportOpen(true);
  }, []);

  const formattedHours = useMemo(() => {
    return place ? formatTimings(place.timings) : strings.place.hoursNotAvailable;
  }, [place]);

  const renderReviewItem = useCallback(
    ({ item }: { item: GetPlaceReviewsResult }) => (
      <ReviewItem
        review={item}
        isMyReview={Boolean(myReview && item.id === myReview.id)}
        onReport={handleReportReview}
      />
    ),
    [myReview, handleReportReview]
  );

  const keyExtractor = useCallback((item: GetPlaceReviewsResult) => item.id, []);

  // Loading state
  if (isLoadingDetails && !place) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <PlaceProfileSkeleton />
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
          accessibilityRole="button"
          accessibilityLabel={strings.place.backButton}
          activeOpacity={0.8}
          style={[
            styles.floatingBackButton,
            {
              top: Math.max(insets.top, 16) + spacing.xs,
              left: spacing.md,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.full,
              shadowColor: colors.text,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>
    );
  }

  // Error state
  if (isErrorDetails && !place) {
    return (
      <View style={[styles.centerStateContainer, { backgroundColor: colors.background }]}>
        <Ionicons
          name="alert-circle-outline"
          size={56}
          color={colors.danger}
          style={{ marginBottom: spacing.md }}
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
          {strings.place.errorLoading}
        </Text>
        <TouchableOpacity
          onPress={() => refetchDetails()}
          accessibilityRole="button"
          accessibilityLabel={strings.place.retry}
          style={[
            styles.stateButton,
            {
              backgroundColor: colors.primary,
              borderRadius: radius.md,
              paddingHorizontal: spacing.xl,
              paddingVertical: spacing.md,
              marginTop: spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.stateButtonText,
              {
                color: colors.surface,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.place.retry}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Not found state
  if (!place) {
    return (
      <View style={[styles.centerStateContainer, { backgroundColor: colors.background }]}>
        <Ionicons
          name="search-outline"
          size={56}
          color={colors.textMuted}
          style={{ marginBottom: spacing.md }}
        />
        <Text
          style={[
            styles.stateTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xl,
              marginBottom: spacing.xs,
            },
          ]}
        >
          {strings.place.notFound}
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
              paddingHorizontal: spacing.xl,
            },
          ]}
        >
          {strings.place.notFoundSubtitle}
        </Text>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
          accessibilityRole="button"
          accessibilityLabel={strings.place.backButton}
          style={[
            styles.stateButton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.md,
              paddingHorizontal: spacing.xl,
              paddingVertical: spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.stateButtonText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.place.backButton}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const hasRating = place.rating_count > 0;
  const ratingText = hasRating
    ? Number(place.rating_avg).toFixed(1)
    : strings.place.newBadge;

  const typeLabel = PLACE_TYPE_LABELS[place.place_type] || place.place_type;
  const priceLabel = place.price_tier ? PRICE_TIER_LABELS[place.price_tier] : null;

  const hasRatingsBreakdown =
    place.avg_taste !== null || place.avg_value !== null || place.avg_hygiene !== null;

  const renderHeader = () => {
    return (
      <View style={styles.headerComponent}>
        {/* Cover Image or Neutral Placeholder */}
        <View
          style={[
            styles.coverContainer,
            {
              backgroundColor: colors.surfaceSubtle,
            },
          ]}
        >
          {place.cover_url ? (
            <Image
              source={{ uri: place.cover_url }}
              style={styles.coverImage}
              contentFit="cover"
              transition={200}
              accessibilityLabel={`${place.name} cover`}
            />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons name="restaurant-outline" size={56} color={colors.textMuted} />
            </View>
          )}

          {/* Floating Back Button */}
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
            accessibilityRole="button"
            accessibilityLabel={strings.place.backButton}
            activeOpacity={0.8}
            style={[
              styles.floatingBackButton,
              {
                top: Math.max(insets.top, 16) + spacing.xs,
                left: spacing.md,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.full,
                shadowColor: colors.text,
              },
            ]}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>

          {/* Floating Edit Place Button for Place Owner */}
          {place.is_mine ? (
            <TouchableOpacity
              onPress={() => router.push(`/owner/manage/${place.id}` as never)}
              accessibilityRole="button"
              accessibilityLabel={strings.place.editPlace}
              activeOpacity={0.8}
              style={[
                styles.floatingBackButton,
                {
                  top: Math.max(insets.top, 16) + spacing.xs,
                  right: spacing.md,
                  left: undefined,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  shadowColor: colors.text,
                  flexDirection: 'row',
                  paddingHorizontal: spacing.md,
                  width: 'auto',
                },
              ]}
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.primary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.place.editPlace}
              </Text>
            </TouchableOpacity>
          ) : user ? (
            <TouchableOpacity
              onPress={handleReportPlacePress}
              accessibilityRole="button"
              accessibilityLabel="Place options"
              activeOpacity={0.8}
              style={[
                styles.floatingBackButton,
                {
                  top: Math.max(insets.top, 16) + spacing.xs,
                  right: spacing.md,
                  left: undefined,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  shadowColor: colors.text,
                },
              ]}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.text} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Offline Notice Banner */}
        {!isOnline ? (
          <View
            style={[
              styles.offlineBanner,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                marginHorizontal: spacing.md,
                marginTop: spacing.md,
                borderRadius: radius.md,
                padding: spacing.sm,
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
              {strings.place.offlineBanner}
            </Text>
          </View>
        ) : null}

        {/* Main Details Body */}
        <View style={[styles.mainDetails, { padding: spacing.md }]}>
          {/* Pending Approval Banner */}
          {place.status === 'pending' ? (
            <View
              style={[
                styles.pendingBanner,
                {
                  backgroundColor: colors.primaryMuted,
                  borderColor: colors.primary,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <View style={styles.pendingHeader}>
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={colors.primary}
                  style={{ marginRight: spacing.xs }}
                />
                <Text
                  style={[
                    styles.pendingTitle,
                    {
                      color: colors.primary,
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.place.pendingApproval}
                </Text>
              </View>
              <Text
                style={[
                  styles.pendingDesc,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  },
                ]}
              >
                {strings.place.pendingApprovalDesc}
              </Text>
            </View>
          ) : null}

          {/* Place Name and Verified Badge */}
          <View style={styles.nameRow}>
            <Text
              style={[
                styles.placeName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xxl,
                  lineHeight: typography.lineHeights.xxl,
                  flex: 1,
                },
              ]}
            >
              {place.name}
            </Text>
            {place.is_owner_verified ? (
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: colors.primaryMuted,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.primary}
                  style={{ marginRight: 2 }}
                />
                <Text
                  style={[
                    styles.verifiedText,
                    {
                      color: colors.primary,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.place.verifiedBadge}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Place Story Pill (Active Public Stories) */}
          <View style={{ marginTop: spacing.xs, marginBottom: spacing.xs }}>
            <PlaceStoryPill placeId={place.id} placeName={place.name} />
          </View>

          {/* Rating Row */}
          <View style={[styles.ratingRow, { marginTop: spacing.xs, marginBottom: spacing.sm }]}>
            {hasRating ? (
              <>
                <RatingStars rating={place.rating_avg} size={16} />
                <Text
                  style={[
                    styles.ratingValueText,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.sm,
                      marginLeft: spacing.xs,
                    },
                  ]}
                >
                  {ratingText}
                </Text>
                <Text
                  style={[
                    styles.ratingCountText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      marginLeft: 4,
                    },
                  ]}
                >
                  ({place.rating_count})
                </Text>
              </>
            ) : (
              <Chip label={strings.place.newBadge} variant="primary" />
            )}
          </View>

          {/* Chips Row: Place type, Price, Diet, Open/Closed */}
          <View style={[styles.chipsContainer, { gap: spacing.xs, marginBottom: spacing.lg }]}>
            {/* Place Type */}
            <Chip label={typeLabel} variant="default" />

            {/* Price Tier */}
            {priceLabel ? <Chip label={priceLabel} variant="default" /> : null}

            {/* Diet Type */}
            {place.diet_type ? (
              <Chip
                label={
                  place.diet_type === 'veg'
                    ? strings.place.veg
                    : place.diet_type === 'non_veg'
                      ? strings.place.nonVeg
                      : strings.place.both
                }
                variant={
                  place.diet_type === 'veg'
                    ? 'success'
                    : place.diet_type === 'non_veg'
                      ? 'danger'
                      : 'default'
                }
              />
            ) : null}

            {/* Open / Closed Tag */}
            {place.is_open !== null ? (
              <Chip
                label={place.is_open ? strings.place.openNow : strings.place.closed}
                variant={place.is_open ? 'success' : 'danger'}
                showDot
              />
            ) : null}
          </View>

          {/* Action Buttons: Navigate (primary), Save, and Share */}
          <View style={[styles.actionButtonsRow, { gap: spacing.sm, marginBottom: spacing.xl }]}>
            <TouchableOpacity
              onPress={handleNavigate}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={strings.place.navigateButton}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                },
              ]}
            >
              <Ionicons
                name="navigate"
                size={18}
                color={colors.surface}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.primaryButtonText,
                  {
                    color: colors.surface,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.place.navigateButton}
              </Text>
            </TouchableOpacity>

            <FavouriteButton
              placeId={place.id}
              placeName={place.name}
              variant="profile"
              onPress={() => setSheetVisible(true)}
            />

            <TouchableOpacity
              onPress={handleShare}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={strings.place.shareButton}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                },
              ]}
            >
              <Ionicons
                name="share-social-outline"
                size={18}
                color={colors.text}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.secondaryButtonText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.place.shareButton}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Owner Story Action: Post today's special */}
          {place.is_mine ? (
            <TouchableOpacity
              onPress={() => router.push(`/story/create?placeId=${place.id}` as never)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={strings.stories.owner.postTodaysSpecial}
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                marginBottom: spacing.sm,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="sparkles"
                size={18}
                color="#FFFFFF"
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={{
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                }}
              >
                {strings.stories.owner.postTodaysSpecial}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Edit Place Action Button for Place Owner */}
          {place.is_mine ? (
            <TouchableOpacity
              onPress={() => router.push(`/owner/manage/${place.id}` as never)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={strings.place.editPlace}
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.primary,
                borderWidth: 1.5,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                marginBottom: spacing.lg,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.primary}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                }}
              >
                {strings.place.editPlace}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Claim Place Banner for Food Place Owners */}
          {canClaimPlace && (
            <View
              style={[
                styles.claimBanner,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              <View style={styles.claimBannerRow}>
                <View style={{ flex: 1, marginRight: spacing.sm }}>
                  <Text
                    style={[
                      styles.claimBannerTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {strings.claimPlace.bannerTitle}
                  </Text>
                  <Text
                    style={[
                      styles.claimBannerSubtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {strings.claimPlace.bannerSubtitle}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push(`/place/${place.id}/claim`)}
                  accessibilityRole="button"
                  accessibilityLabel={strings.claimPlace.claimButton}
                  style={[
                    styles.claimBannerBtn,
                    {
                      backgroundColor: colors.primary,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs + 2,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.claimBannerBtnText,
                      {
                        color: '#FFFFFF',
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.claimPlace.claimButton}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* About Section */}
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.md,
                marginBottom: spacing.lg,
              },
            ]}
          >
            <SectionHeader title={strings.place.aboutTitle} />
            {place.description ? (
              <Text
                style={[
                  styles.descriptionText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.lineHeights.sm,
                    marginBottom: place.address ? spacing.sm : 0,
                  },
                ]}
              >
                {place.description}
              </Text>
            ) : null}

            {place.address ? (
              <View style={[styles.addressRow, { marginTop: spacing.xs }]}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={colors.textMuted}
                  style={{ marginRight: spacing.xs, marginTop: 2 }}
                />
                <Text
                  style={[
                    styles.addressText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.sm,
                      lineHeight: typography.lineHeights.sm,
                      flex: 1,
                    },
                  ]}
                >
                  {place.address}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Hours Section */}
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.md,
                marginBottom: spacing.lg,
              },
            ]}
          >
            <SectionHeader title={strings.place.hoursTitle} />
            <View style={[styles.hoursRow, { alignItems: 'center' }]}>
              <Ionicons
                name="time-outline"
                size={16}
                color={colors.textMuted}
                style={{ marginRight: spacing.xs, marginTop: 2 }}
              />
              <Text
                style={[
                  styles.hoursText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.lineHeights.sm,
                    flex: 1,
                  },
                ]}
              >
                {formattedHours}
              </Text>

              {Boolean(
                (!place.timings ||
                  !place.timings.days ||
                  place.timings.days.length === 0 ||
                  !place.timings.open ||
                  !place.timings.close) &&
                place.is_mine
              ) && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      router.push(`/owner/manage/${place.id}?tab=hours` as never);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={strings.owner.myPlaces.addHoursButton}
                    style={{
                      backgroundColor: colors.primaryMuted,
                      borderColor: colors.primary,
                      borderWidth: 1,
                      borderRadius: radius.sm,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: spacing.xs - 2,
                      marginLeft: spacing.sm,
                    }}
                  >
                    <Text
                      style={{
                        color: colors.primary,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      }}
                    >
                      {strings.owner.myPlaces.addHoursButton}
                    </Text>
                  </TouchableOpacity>
                )}
            </View>
          </View>

          {/* Popular Dishes Section */}
          {dishes.length > 0 ? (
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              <SectionHeader title={strings.place.popularDishesTitle} />
              <View style={{ gap: spacing.sm }}>
                {dishes.map((dish, idx) => (
                  <View
                    key={`${dish.dish_id}-${idx}`}
                    style={[
                      styles.dishRow,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                      },
                    ]}
                  >
                    <View style={styles.dishLeft}>
                      {dish.is_popular ? (
                        <Ionicons
                          name="flame"
                          size={14}
                          color={colors.primary}
                          style={{ marginRight: spacing.xs }}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.dishName,
                          {
                            color: colors.text,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.sm,
                          },
                        ]}
                      >
                        {dish.name}
                      </Text>
                    </View>
                    {dish.price_tier ? (
                      <Chip
                        label={PRICE_TIER_LABELS[dish.price_tier]}
                        variant="default"
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Ratings Breakdown Section */}
          {hasRatingsBreakdown ? (
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              <SectionHeader title={strings.place.ratingsBreakdownTitle} />
              <View style={{ gap: spacing.sm }}>
                {place.avg_taste !== null ? (
                  <View style={styles.breakdownRow}>
                    <Text
                      style={[
                        styles.breakdownLabel,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.place.tasteLabel}
                    </Text>
                    <View style={styles.breakdownScore}>
                      <RatingStars rating={place.avg_taste} size={14} />
                      <Text
                        style={[
                          styles.breakdownScoreText,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.xs,
                            marginLeft: spacing.xs,
                          },
                        ]}
                      >
                        {Number(place.avg_taste).toFixed(1)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {place.avg_value !== null ? (
                  <View style={styles.breakdownRow}>
                    <Text
                      style={[
                        styles.breakdownLabel,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.place.valueLabel}
                    </Text>
                    <View style={styles.breakdownScore}>
                      <RatingStars rating={place.avg_value} size={14} />
                      <Text
                        style={[
                          styles.breakdownScoreText,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.xs,
                            marginLeft: spacing.xs,
                          },
                        ]}
                      >
                        {Number(place.avg_value).toFixed(1)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {place.avg_hygiene !== null ? (
                  <View style={styles.breakdownRow}>
                    <Text
                      style={[
                        styles.breakdownLabel,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.place.hygieneLabel}
                    </Text>
                    <View style={styles.breakdownScore}>
                      <RatingStars rating={place.avg_hygiene} size={14} />
                      <Text
                        style={[
                          styles.breakdownScoreText,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.xs,
                            marginLeft: spacing.xs,
                          },
                        ]}
                      >
                        {Number(place.avg_hygiene).toFixed(1)}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Photos Strip Section (Up to 8 thumbnails; hidden when 0 photos) */}
          {placePhotos.length > 0 ? (
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              <SectionHeader
                title={strings.place.photosTitle}
                subtitle={`(${placePhotos.length})`}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.photosStrip,
                  { gap: spacing.sm, paddingTop: spacing.xs },
                ]}
              >
                {placePhotos.map((photoUrl, photoIdx) => (
                  <PhotoThumbnail
                    key={`place-photo-${photoIdx}-${photoUrl}`}
                    uri={photoUrl}
                    size={80}
                    onPress={() => {
                      setPhotoViewerIndex(photoIdx);
                      setPhotoViewerVisible(true);
                    }}
                    accessibilityLabel={strings.reviews.reviewPhotoLabel.replace(
                      '{index}',
                      String(photoIdx + 1)
                    )}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Section Header for Reviews */}
          <SectionHeader
            title={strings.place.reviewsTitle}
            subtitle={
              place.rating_count > 0 ? `(${place.rating_count})` : undefined
            }
            action={
              place.is_mine ? (
                <Text
                  style={[
                    styles.ownerNoticeText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.reviews.placeOwnerNotice}
                </Text>
              ) : (
                <TouchableOpacity
                  onPress={handleOpenReview}
                  accessibilityRole="button"
                  accessibilityLabel={
                    myReview
                      ? strings.reviews.editYourReview
                      : strings.reviews.writeReview
                  }
                  style={[
                    styles.reviewActionBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                    },
                  ]}
                >
                  <Ionicons
                    name={myReview ? 'create-outline' : 'star-outline'}
                    size={14}
                    color={colors.primary}
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={[
                      styles.reviewActionText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {myReview
                      ? strings.reviews.editYourReview
                      : strings.reviews.writeReview}
                  </Text>
                </TouchableOpacity>
              )
            }
            style={{ marginTop: spacing.sm, marginBottom: spacing.md }}
          />
        </View>
      </View>
    );
  };

  const renderEmptyReviews = () => {
    if (isLoadingReviews) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      );
    }

    return (
      <View
        style={[
          styles.emptyReviewsCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.xl,
            marginHorizontal: spacing.md,
            marginBottom: spacing.xxl,
          },
        ]}
      >
        <Ionicons
          name="chatbubbles-outline"
          size={36}
          color={colors.textMuted}
          style={{ marginBottom: spacing.sm }}
        />
        <Text
          style={[
            styles.emptyReviewsText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
            },
          ]}
        >
          {strings.place.noReviews}
        </Text>

        {!place.is_mine ? (
          <TouchableOpacity
            onPress={handleOpenReview}
            accessibilityRole="button"
            accessibilityLabel={
              myReview
                ? strings.reviews.editYourReview
                : strings.reviews.writeReview
            }
            style={[
              styles.emptyWriteReviewBtn,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                marginTop: spacing.md,
              },
            ]}
          >
            <Ionicons
              name={myReview ? 'create-outline' : 'star'}
              size={16}
              color={colors.surface}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.emptyWriteReviewText,
                {
                  color: colors.surface,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {myReview
                ? strings.reviews.editYourReview
                : strings.reviews.writeReview}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return <View style={{ height: spacing.xxl }} />;
    return (
      <View style={[styles.footerLoader, { paddingVertical: spacing.md }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={reviews}
        keyExtractor={keyExtractor}
        renderItem={renderReviewItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyReviews}
        ListFooterComponent={renderFooter}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.flatListContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      {/* Save Bottom Sheet */}
      <FavouriteSheet
        visible={sheetVisible}
        placeId={place.id}
        placeName={place.name}
        currentListType={place ? favouriteMap?.[place.id] : null}
        onClose={() => setSheetVisible(false)}
        onSelect={handleSaveSelect}
        onRemove={handleSaveRemove}
      />

      {/* Share Options Sheet */}
      <ShareSheet
        visible={isShareSheetOpen}
        onClose={() => setIsShareSheetOpen(false)}
        onSendInChat={handleSendInChatFromShare}
        onShare={handleNativeShareFromShare}
      />

      {/* Send in Chat Sheet */}
      <SendInChatSheet
        visible={isSendInChatOpen}
        target={sendInChatTarget}
        onClose={closeSendInChat}
      />

      {/* Place Photo Viewer */}
      {placePhotos.length > 0 ? (
        <PhotoViewer
          visible={photoViewerVisible}
          photos={placePhotos}
          initialIndex={photoViewerIndex}
          onClose={() => setPhotoViewerVisible(false)}
        />
      ) : null}

      {/* Report Sheet */}
      <ReportSheet
        visible={isReportOpen}
        target={reportTarget}
        onClose={() => setIsReportOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flatListContent: {
    paddingBottom: 32,
  },
  headerComponent: {
    width: '100%',
  },
  coverContainer: {
    width: '100%',
    height: 250,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingBackButton: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  offlineText: {},
  mainDetails: {
    width: '100%',
  },
  pendingBanner: {
    borderWidth: 1,
  },
  pendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pendingTitle: {},
  pendingDesc: {},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  placeName: {},
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedText: {},
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingValueText: {},
  ratingCountText: {},
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  actionButtonsRow: {
    flexDirection: 'row',
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  primaryButtonText: {},
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {},
  sectionCard: {
    borderWidth: 1,
  },
  descriptionText: {},
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  addressText: {},
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  hoursText: {},
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dishLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dishName: {
    flexShrink: 1,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  breakdownLabel: {},
  breakdownScore: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breakdownScoreText: {},
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyReviewsCard: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyReviewsText: {},
  ownerNoticeText: {},
  reviewActionBtn: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewActionText: {},
  emptyWriteReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyWriteReviewText: {},
  photosStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
  },
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  stateTitle: {
    textAlign: 'center',
  },
  stateSubtitle: {},
  stateButton: {},
  stateButtonText: {},
  claimBanner: {
    borderWidth: 1,
  },
  claimBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  claimBannerTitle: {},
  claimBannerSubtitle: {},
  claimBannerBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBannerBtnText: {},
});
