import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Linking,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { CommentsSheet, useToggleLike } from '@/features/engagement';
import {
  FavouriteListType,
  FavouriteSheet,
  useFavouriteMap,
  useRemoveFavourite,
  useSaveFavourite,
} from '@/features/favourites';
import { useOnlineStatus, useUserLocation } from '@/features/map/hooks';
import { useTheme } from '@/theme';
import { mapCravesErrorMessage } from '../api';
import { useCravesFeed, UseCravesFeedCoords } from '../hooks';
import { CravesFeedItem, CravesFeedScope } from '../types';
import { getSessionScope, setSessionScope } from '../utils/scope-store';
import { CravesSkeleton } from './craves-skeleton';
import { FeedItem } from './feed-item';
import { ScopeSwitch } from './scope-switch';
import { SendInChatSheet, useSendInChat } from '@/features/chat';
import { NotificationBell } from '@/features/notifications';
import { ShareSheet, useShare } from '@/features/share';
import { useBlockUser } from '@/features/chat/hooks/use-block-user';
import { RestrictionBanner, useMyRestriction } from '@/features/moderation';
import { useFeedViewTracker } from '@/features/ranking';
import { ReportSheet, ReportTarget } from '@/features/reports';

const BACKGROUND_REFRESH_THRESHOLD_MS = 30 * 60 * 1000;
const LOCATION_RESET_DISTANCE_KM = 2.0;

function getDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export const CravesScreen = memo(function CravesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { colors, radius, spacing, typography } = useTheme();
  const isOnline = useOnlineStatus();
  const location = useUserLocation();
  const { isRestricted, checkRestrictedAction, refetch: refetchRestriction } = useMyRestriction();

  useFocusEffect(
    useCallback(() => {
      refetchRestriction();
    }, [refetchRestriction])
  );

  // Scope state initialized from session store
  const [scope, setScope] = useState<CravesFeedScope>(() => {
    return getSessionScope() ?? 'nearby';
  });

  // Stable feed session timestamp (created once lazily, updated only on explicit reset triggers)
  const [asOf, setAsOf] = useState<string>(() => new Date().toISOString());
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const flatListRef = useRef<FlatList<CravesFeedItem>>(null);

  // Sync initial scope with location status if user hasn't explicitly picked a scope
  useEffect(() => {
    if (getSessionScope() == null) {
      if (location.status === 'denied') {
        setScope('all');
      } else if (location.status === 'granted') {
        setScope('nearby');
      }
    }
  }, [location.status]);

  // Feed query
  const coords: UseCravesFeedCoords | undefined = useMemo(() => {
    if (location.coords) {
      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
    }
    return undefined;
  }, [location.coords]);

  const {
    items,
    isLoading,
    isError,
    error,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    isRefetching,
  } = useCravesFeed(scope, coords, asOf);

  // End manual refresh indicator once the new asOf page finishes fetching
  useEffect(() => {
    if (isManualRefreshing && !isFetching) {
      setIsManualRefreshing(false);
    }
  }, [isManualRefreshing, isFetching]);

  // Reset feed session if user's location shifts by > 2 km (and not currently fetching)
  const lastFeedCoordsRef = useRef<UseCravesFeedCoords | null>(null);
  useEffect(() => {
    if (!coords) return;
    if (!lastFeedCoordsRef.current) {
      lastFeedCoordsRef.current = coords;
      return;
    }
    const movedKm = getDistanceKm(
      lastFeedCoordsRef.current.latitude,
      lastFeedCoordsRef.current.longitude,
      coords.latitude,
      coords.longitude
    );
    if (movedKm > LOCATION_RESET_DISTANCE_KM && !isFetching) {
      lastFeedCoordsRef.current = coords;
      setAsOf(new Date().toISOString());
      setActivePostId(null);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [coords, isFetching]);

  // Measured height of list container
  const [listHeight, setListHeight] = useState<number>(0);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [isActiveVideoPlaying, setIsActiveVideoPlaying] = useState(true);

  // Set initial active item when items load or reset
  useEffect(() => {
    if (items.length > 0 && activePostId == null) {
      setActivePostId(items[0].post_id);
      setIsActiveVideoPlaying(true);
    }
  }, [items, activePostId]);

  useEffect(() => {
    setIsActiveVideoPlaying(true);
  }, [activePostId]);

  // Screen focus & app state for video playback and 30-min background reset
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
      };
    }, [])
  );

  const [appState, setAppState] = useState(AppState.currentState);
  const backgroundedAtRef = useRef<number | null>(null);
  const isFetchingRef = useRef(isFetching);
  isFetchingRef.current = isFetching;

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'background') {
        if (backgroundedAtRef.current == null) {
          backgroundedAtRef.current = Date.now();
        }
      } else if (nextState === 'active') {
        if (
          backgroundedAtRef.current != null &&
          Date.now() - backgroundedAtRef.current > BACKGROUND_REFRESH_THRESHOLD_MS &&
          !isFetchingRef.current
        ) {
          setAsOf(new Date().toISOString());
          setActivePostId(null);
          flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
        }
        backgroundedAtRef.current = null;
      }
      setAppState(nextState);
    });
    return () => {
      sub.remove();
    };
  }, []);

  // Favourite sheet state
  const [favouriteSheetVisible, setFavouriteSheetVisible] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<{ id: string; name: string } | null>(null);

  // Comments sheet state
  const [commentsSheetState, setCommentsSheetState] = useState<{
    visible: boolean;
    postId: string | null;
    count: number;
  }>({
    visible: false,
    postId: null,
    count: 0,
  });

  // Share state (pauses video playback while open)
  const [activeShareItem, setActiveShareItem] = useState<CravesFeedItem | null>(null);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const { sharePost } = useShare();
  const {
    isOpen: isSendInChatOpen,
    target: sendInChatTarget,
    openSendInChat,
    closeSendInChat,
  } = useSendInChat();

  // Report sheet state
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportSheetVisible, setReportSheetVisible] = useState(false);
  const blockMutation = useBlockUser();

  const isPlaybackAllowed =
    isScreenFocused &&
    appState === 'active' &&
    !favouriteSheetVisible &&
    !commentsSheetState.visible &&
    !isShareSheetOpen &&
    !isSendInChatOpen &&
    !reportSheetVisible;

  const activeFeedItem = useMemo(() => {
    if (!activePostId) return null;
    const found = items.find(i => i.post_id === activePostId);
    if (!found) return null;
    return {
      postId: found.post_id,
      authorId: found.author_id,
      mediaType: found.media_type,
    };
  }, [items, activePostId]);

  useFeedViewTracker({
    activeItem: activeFeedItem,
    isActiveAllowed: isPlaybackAllowed,
    isVideoPlaying: isActiveVideoPlaying,
    sessionKey: asOf,
  });

  const handlePressOptions = useCallback(
    (feedItem: CravesFeedItem) => {
      const username = feedItem.author_username || 'user';
      Alert.alert(
        `@${username}`,
        undefined,
        [
          { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
          {
            text: strings.reports.reportAction,
            onPress: () => {
              setReportTarget({
                targetType: 'post',
                targetId: feedItem.post_id,
                authorId: feedItem.author_id,
                authorUsername: feedItem.author_username,
              });
              setReportSheetVisible(true);
            },
          },
          {
            text: strings.reports.blockUser.replace('{username}', username),
            style: 'destructive',
            onPress: () => {
              Alert.alert(
                strings.reports.blockUserConfirmTitle.replace('{username}', username),
                strings.reports.blockUserConfirmMessage,
                [
                  { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
                  {
                    text: strings.reports.blockUserConfirm,
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await blockMutation.mutateAsync({
                          targetUserId: feedItem.author_id,
                          block: true,
                        });
                      } catch (err) {
                        Alert.alert(
                          strings.common?.error ?? 'Error',
                          err instanceof Error ? err.message : strings.reports.errors.generic
                        );
                      }
                    },
                  },
                ]
              );
            },
          },
        ]
      );
    },
    [blockMutation]
  );

  const handleSharePost = useCallback((item: CravesFeedItem) => {
    setActiveShareItem(item);
    setIsShareSheetOpen(true);
  }, []);

  const handleSendInChatFromShare = useCallback(() => {
    if (!activeShareItem) return;
    openSendInChat({
      kind: 'post',
      postId: activeShareItem.post_id,
      placeId: activeShareItem.place_id,
      preview: {
        title: activeShareItem.dish_name || activeShareItem.place_name || 'Post',
        subtitle: activeShareItem.dish_name ? activeShareItem.place_name : undefined,
        thumbnailUrl: activeShareItem.thumbnail_url,
      },
    });
  }, [activeShareItem, openSendInChat]);

  const handleNativeShareFromShare = useCallback(() => {
    if (!activeShareItem) return;
    void sharePost({
      id: activeShareItem.post_id,
      dishName: activeShareItem.dish_name,
      placeName: activeShareItem.place_name,
      placeId: activeShareItem.place_id,
    });
  }, [activeShareItem, sharePost]);

  // Toggle Like Mutation
  const toggleLikeMutation = useToggleLike();

  const handleToggleLike = useCallback(
    (postId: string, liked: boolean) => {
      toggleLikeMutation.mutate({ postId, liked });
    },
    [toggleLikeMutation]
  );

  const handleOpenCommentsSheet = useCallback(
    (postId: string, commentCount: number) => {
      setCommentsSheetState({
        visible: true,
        postId,
        count: commentCount,
      });
    },
    []
  );

  const handleCloseCommentsSheet = useCallback(() => {
    setCommentsSheetState(prev => ({ ...prev, visible: false }));
  }, []);

  // Stable references for onViewableItemsChanged
  const itemsLengthRef = useRef(items.length);
  itemsLengthRef.current = items.length;

  const hasNextPageRef = useRef(Boolean(hasNextPage));
  hasNextPageRef.current = Boolean(hasNextPage);

  const isFetchingNextPageRef = useRef(isFetchingNextPage);
  isFetchingNextPageRef.current = isFetchingNextPage;

  const fetchNextPageRef = useRef(fetchNextPage);
  fetchNextPageRef.current = fetchNextPage;

  const onViewableItemsChanged = useRef<
    NonNullable<React.ComponentProps<typeof FlatList<CravesFeedItem>>['onViewableItemsChanged']>
  >(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      const topItem = viewableItems[0];
      if (topItem?.item) {
        const feedItem = topItem.item as CravesFeedItem;
        setActivePostId(feedItem.post_id);
      }

      // Prefetch when within 3 items of the end
      const lastVisible = viewableItems[viewableItems.length - 1];
      if (
        lastVisible &&
        lastVisible.index != null &&
        lastVisible.index >= itemsLengthRef.current - 3
      ) {
        if (hasNextPageRef.current && !isFetchingNextPageRef.current) {
          fetchNextPageRef.current();
        }
      }
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80,
  }).current;

  // Scope switcher handler
  const handleScopeChange = useCallback(
    (newScope: CravesFeedScope) => {
      if (newScope === scope) return;
      setScope(newScope);
      setSessionScope(newScope);
      setAsOf(new Date().toISOString());
      setActivePostId(null);
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [scope]
  );

  // Navigation handlers
  const handleOpenPlace = useCallback(
    (placeId: string) => {
      router.push(`/place/${placeId}` as Href);
    },
    [router]
  );

  const handleOpenPost = useCallback(
    (postId: string) => {
      router.push(`/post/${postId}` as Href);
    },
    [router]
  );

  const handleCreatePost = useCallback(() => {
    if (checkRestrictedAction()) return;
    router.push('/create-post' as Href);
  }, [checkRestrictedAction, router]);

  // Favourites mutation
  const { data: favouriteMap } = useFavouriteMap();
  const saveMutation = useSaveFavourite();
  const removeMutation = useRemoveFavourite();

  const handleOpenFavouriteSheet = useCallback(
    (placeId: string, placeName: string) => {
      setSelectedPlace({ id: placeId, name: placeName });
      setFavouriteSheetVisible(true);
    },
    []
  );

  const handleSaveSelect = useCallback(
    (listType: FavouriteListType) => {
      if (selectedPlace) {
        saveMutation.mutate({ placeId: selectedPlace.id, listType });
      }
    },
    [selectedPlace, saveMutation]
  );

  const handleSaveRemove = useCallback(() => {
    if (selectedPlace) {
      removeMutation.mutate(selectedPlace.id);
    }
  }, [selectedPlace, removeMutation]);

  // Pull to refresh handler: new asOf + scroll to top + wait for new page
  const handleRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    setAsOf(new Date().toISOString());
    setActivePostId(null);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  // Render feed item
  const renderItem = useCallback(
    ({ item }: { item: CravesFeedItem }) => {
      return (
        <FeedItem
          item={item}
          isActive={item.post_id === activePostId}
          isPlaybackAllowed={isPlaybackAllowed}
          itemHeight={listHeight}
          onOpenPlace={handleOpenPlace}
          onOpenPost={handleOpenPost}
          onOpenFavouriteSheet={handleOpenFavouriteSheet}
          onOpenCommentsSheet={handleOpenCommentsSheet}
          onToggleYum={handleToggleLike}
          onPressShare={handleSharePost}
          onPressOptions={handlePressOptions}
          onPlaybackStateChange={
            item.post_id === activePostId ? setIsActiveVideoPlaying : undefined
          }
        />
      );
    },
    [
      activePostId,
      isPlaybackAllowed,
      listHeight,
      handleOpenPlace,
      handleOpenPost,
      handleOpenFavouriteSheet,
      handleOpenCommentsSheet,
      handleToggleLike,
      handleSharePost,
      handlePressOptions,
    ]
  );

  const keyExtractor = useCallback((item: CravesFeedItem) => item.post_id, []);

  const getItemLayout = useCallback(
    (_: ArrayLike<CravesFeedItem> | null | undefined, index: number) => ({
      length: listHeight,
      offset: listHeight * index,
      index,
    }),
    [listHeight]
  );

  // Footer component
  const ListFooterComponent = useMemo(() => {
    if (isFetchingNextPage) {
      return (
        <View style={[styles.footerContainer, { paddingVertical: spacing.lg }]}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      );
    }
    if (!hasNextPage && items.length > 0) {
      return (
        <View style={[styles.footerContainer, { paddingVertical: spacing.xl }]}>
          <Text
            style={[
              styles.caughtUpText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.craves.caughtUp}
          </Text>
        </View>
      );
    }
    return undefined;
  }, [
    isFetchingNextPage,
    hasNextPage,
    items.length,
    colors.primary,
    colors.textMuted,
    spacing.lg,
    spacing.xl,
    typography,
  ]);

  // Empty state component
  const ListEmptyComponent = useMemo(() => {
    if (isLoading || listHeight === 0) {
      return <CravesSkeleton height={listHeight > 0 ? listHeight : undefined} />;
    }

    if (isError) {
      return (
        <View
          style={[
            styles.emptyContainer,
            { height: listHeight > 0 ? listHeight : undefined, padding: spacing.xl },
          ]}
        >
          <Ionicons
            name="alert-circle-outline"
            size={56}
            color={colors.danger}
            style={{ marginBottom: spacing.md }}
          />
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.common.error}
          </Text>
          <Text
            style={[
              styles.emptyMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginBottom: spacing.lg,
              },
            ]}
          >
            {mapCravesErrorMessage(error)}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleRefresh}
            accessibilityRole="button"
            accessibilityLabel={strings.common.retry}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.actionButtonText,
                {
                  color: colors.mediaText,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (scope === 'nearby') {
      return (
        <View
          style={[
            styles.emptyContainer,
            { height: listHeight > 0 ? listHeight : undefined, padding: spacing.xl },
          ]}
        >
          <Ionicons
            name="location-outline"
            size={56}
            color={colors.textMuted}
            style={{ marginBottom: spacing.md }}
          />
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.craves.emptyNearYouTitle}
          </Text>
          <Text
            style={[
              styles.emptyMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginBottom: spacing.lg,
              },
            ]}
          >
            {strings.craves.emptyNearYouMessage}
          </Text>
          <View style={styles.emptyButtonsRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleScopeChange('all')}
              accessibilityRole="button"
              accessibilityLabel={strings.craves.seeAll}
              style={[
                styles.actionButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.sm,
                  marginRight: spacing.sm,
                },
              ]}
            >
              <Text
                style={[
                  styles.actionButtonText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.craves.seeAll}
              </Text>
            </TouchableOpacity>
            {session && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleCreatePost}
                accessibilityRole="button"
                accessibilityLabel={strings.craves.createPost}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.lg,
                    paddingVertical: spacing.sm,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionButtonText,
                    {
                      color: colors.mediaText,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.craves.createPost}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.emptyContainer,
          { height: listHeight > 0 ? listHeight : undefined, padding: spacing.xl },
        ]}
      >
        <Ionicons
          name="sparkles-outline"
          size={56}
          color={colors.textMuted}
          style={{ marginBottom: spacing.md }}
        />
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
              marginBottom: spacing.xs,
            },
          ]}
        >
          {strings.craves.emptyAllTitle}
        </Text>
        <Text
          style={[
            styles.emptyMessage,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
              marginBottom: spacing.lg,
            },
          ]}
        >
          {strings.craves.emptyAllMessage}
        </Text>
        {session && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleCreatePost}
            accessibilityRole="button"
            accessibilityLabel={strings.craves.createPost}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.actionButtonText,
                {
                  color: colors.mediaText,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.craves.createPost}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }, [
    isLoading,
    isError,
    error,
    scope,
    listHeight,
    session,
    colors,
    radius,
    spacing,
    typography,
    handleRefresh,
    handleScopeChange,
    handleCreatePost,
  ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Floating Header */}
      <View
        style={[
          styles.floatingHeader,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.xs,
          },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.headerRow} pointerEvents="box-none">
          {/* Spacer to balance create button + bell and keep ScopeSwitch centered */}
          <View style={styles.headerSideSpacer} />

          {/* Segmented Scope Switch */}
          <View pointerEvents="auto">
            <ScopeSwitch scope={scope} onScopeChange={handleScopeChange} />
          </View>

          {/* Right Header Actions: Bell & Create Button */}
          <View style={styles.headerRightActions} pointerEvents="box-none">
            {session && <NotificationBell style={{ marginRight: spacing.xs, width: 36, height: 36 }} />}
            {session && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleCreatePost}
                accessibilityRole="button"
                accessibilityLabel={strings.craves.createPost}
                style={[
                  styles.createButton,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.full,
                    opacity: isRestricted ? 0.4 : 1,
                  },
                ]}
              >
                <Ionicons name="add" size={24} color={colors.mediaText} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Restriction Banner */}
        <RestrictionBanner />

        {/* Location Banner (shown when location is denied and not dismissed) */}
        {location.status === 'denied' && !isBannerDismissed && (
          <View
            style={[
              styles.bannerContainer,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                marginTop: spacing.xs,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
              },
            ]}
            pointerEvents="auto"
          >
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.primary}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.bannerText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
              numberOfLines={1}
            >
              {strings.craves.locationBanner}
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => Linking.openSettings()}
              accessibilityRole="button"
              accessibilityLabel={strings.craves.openSettings}
              style={{ marginHorizontal: spacing.xs }}
            >
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.craves.openSettings}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setIsBannerDismissed(true)}
              accessibilityRole="button"
              accessibilityLabel={strings.common.close}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {/* Offline Banner */}
        {!isOnline && (
          <View
            style={[
              styles.bannerContainer,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                marginTop: spacing.xs,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
              },
            ]}
            pointerEvents="auto"
          >
            <Ionicons
              name="cloud-offline-outline"
              size={14}
              color={colors.textMuted}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.bannerText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
              numberOfLines={1}
            >
              {strings.craves.offlineNotice}
            </Text>
          </View>
        )}
      </View>

      {/* Main Feed Container */}
      <View
        style={styles.feedContainer}
        onLayout={e => {
          const { height } = e.nativeEvent.layout;
          if (height > 0 && Math.abs(height - listHeight) > 1) {
            setListHeight(height);
          }
        }}
      >
        {listHeight > 0 && (
          <FlatList
            ref={flatListRef}
            data={items}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
            snapToInterval={listHeight}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum={true}
            showsVerticalScrollIndicator={false}
            windowSize={3}
            maxToRenderPerBatch={2}
            initialNumToRender={1}
            removeClippedSubviews={Platform.OS === 'android' ? false : true}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            refreshControl={
              <RefreshControl
                refreshing={isManualRefreshing || isRefetching}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            ListEmptyComponent={ListEmptyComponent}
            ListFooterComponent={ListFooterComponent}
          />
        )}
      </View>

      {/* Favourites Bottom Sheet */}
      <FavouriteSheet
        visible={favouriteSheetVisible}
        placeId={selectedPlace?.id ?? null}
        placeName={selectedPlace?.name}
        currentListType={selectedPlace ? favouriteMap?.[selectedPlace.id] : null}
        onClose={() => setFavouriteSheetVisible(false)}
        onSelect={handleSaveSelect}
        onRemove={handleSaveRemove}
      />

      {/* Comments Bottom Sheet */}
      <CommentsSheet
        visible={commentsSheetState.visible}
        postId={commentsSheetState.postId}
        commentCount={commentsSheetState.count}
        onClose={handleCloseCommentsSheet}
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

      {/* Report Sheet */}
      <ReportSheet
        visible={reportSheetVisible}
        target={reportTarget}
        onClose={() => setReportSheetVisible(false)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSideSpacer: {
    width: 84,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerRightActions: {
    width: 84,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  createButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerText: {
    marginRight: 4,
  },
  feedContainer: {
    flex: 1,
  },
  footerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  caughtUpText: {
    letterSpacing: 0.2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptyMessage: {
    maxWidth: 280,
  },
  emptyButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    letterSpacing: 0.2,
  },
});
