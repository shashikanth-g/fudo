import { Avatar } from '@/components';
import { STORY_MEDIA_CONFIG, strings } from '@/config';
import { useSession } from '@/features/auth';
import { formatTimeAgo } from '@/features/engagement/utils/format-time-ago';
import { getPlaceDetails } from '@/features/places/api';
import { useTrackPlaceEvent } from '@/features/insights';
import { ReportSheet } from '@/features/reports';
import { useTheme } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Dimensions,
  Linking,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useDeleteStory,
  useMarkViewed,
  useUserStories,
} from '../hooks';
import {
  getNextStoryUserId,
  getPrevStoryUserId,
} from '../store/story-feed-store';
import { UserStoryItem } from '../types';
import { StoryLabelChip } from './story-label-chip';
import { StoryProgressBar } from './story-progress-bar';
import { ViewersSheet } from './viewers-sheet';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface StoryVideoItemProps {
  uri: string;
  isMuted: boolean;
  isPaused: boolean;
  onDurationReady: (durationSec: number) => void;
  onBufferingChange: (buffering: boolean) => void;
}

const StoryVideoItem = memo(function StoryVideoItem({
  uri,
  isMuted,
  isPaused,
  onDurationReady,
  onBufferingChange,
}: StoryVideoItemProps) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
    p.muted = isMuted;
    p.play();
  });

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  useEffect(() => {
    if (isPaused) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, isPaused]);

  useEffect(() => {
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'loading') {
        onBufferingChange(true);
      } else if (status === 'readyToPlay') {
        onBufferingChange(false);
        if (player.duration > 0) {
          onDurationReady(player.duration);
        }
      } else if (status === 'error') {
        onBufferingChange(false);
      }
    });

    return () => {
      statusSub.remove();
      player.pause();
    };
  }, [player, onDurationReady, onBufferingChange]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
});

export interface StoryViewerProps {
  userId: string;
  placeId?: string;
  isScreenFocused?: boolean;
}

export const StoryViewer = memo(function StoryViewer({
  userId,
  placeId,
  isScreenFocused = true,
}: StoryViewerProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, typography, radius } = useTheme();
  const { user } = useSession();
  const { track } = useTrackPlaceEvent();
  const myId = user?.id;
  const isMe = myId === userId;

  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => sub.remove();
  }, []);

  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      setAppActive(state === 'active');
    });
    return () => sub.remove();
  }, []);

  // Fetch stories of target user
  const {
    data: rawStories = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useUserStories(userId);

  // Filter client-side by placeId when provided
  const stories = useMemo(() => {
    if (!placeId) return rawStories;
    return rawStories.filter(s => s.place_id === placeId);
  }, [rawStories, placeId]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [videoDurationMs, setVideoDurationMs] = useState<number | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isViewersOpen, setIsViewersOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const dragY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const touchStartTimeRef = useRef(0);

  const { markViewed } = useMarkViewed();
  const deleteMutation = useDeleteStory();

  // Pick initial story: first unseen story or index 0 (always 0 for my own stories)
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current && stories.length > 0) {
      initializedRef.current = true;
      const firstUnseenIdx = isMe ? 0 : stories.findIndex(s => !s.seen);
      if (firstUnseenIdx >= 0) {
        setCurrentIndex(firstUnseenIdx);
      } else {
        setCurrentIndex(0);
      }
    }
  }, [stories, isMe]);

  const currentStory: UserStoryItem | undefined = stories[currentIndex];

  // Mark viewed when currentStory changes
  useEffect(() => {
    if (currentStory && isScreenFocused && appActive) {
      markViewed({
        storyId: currentStory.story_id,
        authorId: currentStory.user_id,
      });
    }
  }, [currentStory, isScreenFocused, appActive, markViewed]);

  // Preload next photo
  useEffect(() => {
    const nextStory = stories[currentIndex + 1];
    if (nextStory && nextStory.media_type === 'photo' && nextStory.media_url) {
      void Image.prefetch(nextStory.media_url);
    }
  }, [currentIndex, stories]);

  // Close viewer gracefully
  const handleDismissViewer = useCallback(() => {
    if (reduceMotion) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/chat');
        }
      });
    } else {
      Animated.timing(dragY, {
        toValue: SCREEN_HEIGHT,
        duration: 220,
        useNativeDriver: true,
      }).start(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/chat');
        }
      });
    }
  }, [reduceMotion, fadeAnim, dragY, router]);

  // Navigation across authors or within author stories
  const handleNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setVideoDurationMs(null);
      setCurrentIndex(prev => prev + 1);
    } else {
      if (placeId) {
        // When viewing for a place, do NOT chain to next person - close instead
        handleDismissViewer();
      } else {
        // Reached the end of current user's stories: move to next user in feed
        const nextUserId = getNextStoryUserId(userId);
        if (nextUserId) {
          router.replace(`/story/${nextUserId}` as Href);
        } else {
          handleDismissViewer();
        }
      }
    }
  }, [currentIndex, stories.length, placeId, userId, router, handleDismissViewer]);

  const handlePrevious = useCallback(() => {
    if (currentIndex > 0) {
      setVideoDurationMs(null);
      setCurrentIndex(prev => prev - 1);
    } else {
      if (placeId) {
        // When viewing for a place, restart from current author's first story
        setVideoDurationMs(null);
        setCurrentIndex(0);
      } else {
        // At the first story: check if previous user exists in feed
        const prevUserId = getPrevStoryUserId(userId);
        if (prevUserId) {
          router.replace(`/story/${prevUserId}` as Href);
        } else {
          // Restart current story progress
          setVideoDurationMs(null);
          setCurrentIndex(0);
        }
      }
    }
  }, [currentIndex, placeId, userId, router]);

  // Place action: Visit place profile
  const handleVisitPlace = useCallback(() => {
    if (!currentStory?.place_id) return;
    setIsHolding(true);
    router.push(`/place/${currentStory.place_id}` as Href);
  }, [currentStory?.place_id, router]);

  // Place action: Directions
  const handleDirections = useCallback(async () => {
    if (!currentStory?.place_id) return;
    track(currentStory.place_id, 'directions');
    setIsHolding(true);
    setIsNavigating(true);
    try {
      const placeDetails = await getPlaceDetails(currentStory.place_id);
      if (!placeDetails || placeDetails.place_lat == null || placeDetails.place_lng == null) {
        Alert.alert(strings.common.error, strings.stories.owner.directionsError);
        return;
      }
      const lat = placeDetails.place_lat;
      const lng = placeDetails.place_lng;
      const appleUrl = `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
      const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
      const url = Platform.OS === 'ios' ? appleUrl : googleUrl;

      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(googleUrl);
      }
    } catch {
      Alert.alert(strings.common.error, strings.stories.owner.directionsError);
    } finally {
      setIsNavigating(false);
      setIsHolding(false);
    }
  }, [currentStory?.place_id, track]);

  // Pause determination
  const isPaused =
    isHolding ||
    isBuffering ||
    isMenuOpen ||
    isViewersOpen ||
    isNavigating ||
    isReportOpen ||
    !isScreenFocused ||
    !appActive;

  // Duration for current story: 5000ms for photo, videoDurationMs for video
  const storyDurationMs = useMemo(() => {
    if (!currentStory) return 5000;
    if (currentStory.media_type === 'video') {
      return videoDurationMs ?? 15000;
    }
    return STORY_MEDIA_CONFIG.photoDisplayDurationMs;
  }, [currentStory, videoDurationMs]);

  const handleVideoDurationReady = useCallback((durationSec: number) => {
    setVideoDurationMs(Math.round(durationSec * 1000));
  }, []);

  const handleBufferingChange = useCallback((buffering: boolean) => {
    setIsBuffering(buffering);
  }, []);

  // Menu action
  const handleOpenMenu = useCallback(() => {
    if (!currentStory) return;
    setIsMenuOpen(true);

    if (isMe) {
      Alert.alert(
        strings.stories.viewer.menuA11y,
        undefined,
        [
          {
            text: strings.common.cancel,
            style: 'cancel',
            onPress: () => setIsMenuOpen(false),
          },
          {
            text: strings.stories.viewer.deleteStory,
            style: 'destructive',
            onPress: () => {
              setIsMenuOpen(false);
              deleteMutation.confirmAndDelete(
                {
                  storyId: currentStory.story_id,
                  mediaUrls: [currentStory.media_url, currentStory.thumbnail_url],
                },
                () => {
                  if (stories.length <= 1) {
                    handleDismissViewer();
                  } else {
                    handleNext();
                  }
                }
              );
            },
          },
        ]
      );
    } else {
      Alert.alert(
        strings.stories.viewer.menuA11y,
        undefined,
        [
          {
            text: strings.common.cancel,
            style: 'cancel',
            onPress: () => setIsMenuOpen(false),
          },
          {
            text: strings.stories.viewer.viewProfile,
            onPress: () => {
              setIsMenuOpen(false);
              router.push(`/user/${currentStory.user_id}` as Href);
            },
          },
          {
            text: strings.reports.reportStory,
            onPress: () => {
              setIsMenuOpen(false);
              setIsReportOpen(true);
            },
          },
        ]
      );
    }
  }, [currentStory, isMe, deleteMutation, stories.length, handleDismissViewer, handleNext, router]);

  // Gestures setup with PanResponder
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return Math.abs(gestureState.dy) > 10;
        },
        onPanResponderGrant: () => {
          dragY.setValue(0);
          setIsHolding(true);
          touchStartTimeRef.current = Date.now();
        },
        onPanResponderMove: (_, gestureState) => {
          if (gestureState.dy > 0) {
            dragY.setValue(gestureState.dy);
          }
        },
        onPanResponderRelease: (_, gestureState) => {
          setIsHolding(false);
          const duration = Date.now() - touchStartTimeRef.current;
          const totalDy = gestureState.dy;
          const totalDx = gestureState.dx;

          // Swipe down to dismiss
          if (totalDy > 80 || gestureState.vy > 0.5) {
            handleDismissViewer();
            return;
          }

          // Return to origin if small drag
          Animated.spring(dragY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 4,
          }).start();

          // Quick tap area check (< 260ms and minimal movement)
          if (duration < 260 && Math.abs(totalDx) < 15 && Math.abs(totalDy) < 15) {
            const tapX = gestureState.x0;
            if (tapX < SCREEN_WIDTH * 0.35) {
              handlePrevious();
            } else {
              handleNext();
            }
          }
        },
        onPanResponderTerminate: () => {
          setIsHolding(false);
          Animated.spring(dragY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [handlePrevious, handleNext, handleDismissViewer, dragY]
  );

  // Fallback states
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar style="light" />
        <Ionicons name="alert-circle-outline" size={48} color="#FFFFFF" />
        <Text style={[styles.errorText, { fontFamily: typography.fontFamily.medium }]}>
          {error?.message || strings.stories.errors.generic}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void refetch()}
          accessibilityRole="button"
          accessibilityLabel={strings.common.retry}
          style={[styles.retryBtn, { borderRadius: radius.full }]}
        >
          <Text style={[styles.retryText, { fontFamily: typography.fontFamily.semiBold }]}>
            {strings.common.retry}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleDismissViewer}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
          style={[styles.closeFallbackBtn, { borderRadius: radius.full }]}
        >
          <Text style={[styles.closeFallbackText, { fontFamily: typography.fontFamily.medium }]}>
            {strings.common.close}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (stories.length === 0 || !currentStory) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar style="light" />
        <Ionicons name="images-outline" size={48} color="rgba(255, 255, 255, 0.7)" />
        <Text style={[styles.errorText, { fontFamily: typography.fontFamily.medium }]}>
          {strings.stories.viewer.unavailable}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleDismissViewer}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
          style={[styles.closeFallbackBtn, { borderRadius: radius.full, marginTop: 16 }]}
        >
          <Text style={[styles.closeFallbackText, { fontFamily: typography.fontFamily.medium }]}>
            {strings.common.close}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const relativeTime = formatTimeAgo(currentStory.created_at);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <Animated.View
        style={[
          styles.animatedCanvas,
          {
            opacity: reduceMotion ? fadeAnim : 1,
            transform: reduceMotion ? [] : [{ translateY: dragY }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        {/* Media Player / Image */}
        {currentStory.media_type === 'video' ? (
          <StoryVideoItem
            key={`video-${currentStory.story_id}`}
            uri={currentStory.media_url}
            isMuted={isMuted}
            isPaused={isPaused}
            onDurationReady={handleVideoDurationReady}
            onBufferingChange={handleBufferingChange}
          />
        ) : (
          <Image
            key={`photo-${currentStory.story_id}`}
            source={{ uri: currentStory.media_url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            priority="high"
            transition={100}
          />
        )}

        {/* Buffering Indicator */}
        {isBuffering && (
          <View style={styles.bufferingOverlay} pointerEvents="none">
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        )}

        {/* Top Header & Progress */}
        <View
          style={[
            styles.topOverlay,
            {
              paddingTop: Math.max(insets.top, 16),
            },
          ]}
          pointerEvents="box-none"
        >
          {/* Progress Segments */}
          <StoryProgressBar
            totalCount={stories.length}
            currentIndex={currentIndex}
            durationMs={storyDurationMs}
            isPaused={isPaused}
            onComplete={handleNext}
          />

          {/* Header Row */}
          <View style={styles.headerRow} pointerEvents="box-none">
            <View style={styles.headerAuthor}>
              <Avatar
                url={null}
                name={isMe ? strings.stories.bar.yourStory : (currentStory.place_name || 'Story')}
                size={34}
              />
              <View style={styles.authorTextCol}>
                <View style={styles.authorTitleRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.authorName,
                      {
                        color: colors.storyTextOnMedia,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {isMe ? strings.stories.bar.yourStory : (currentStory.place_name || 'Story')}
                  </Text>
                  {Boolean(currentStory.label) && (
                    <View style={{ marginLeft: 6 }}>
                      <StoryLabelChip label={currentStory.label!} size="sm" />
                    </View>
                  )}
                </View>
                {Boolean(relativeTime) && (
                  <Text
                    style={[
                      styles.authorTime,
                      {
                        color: colors.storyTextOnMediaMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {relativeTime}
                  </Text>
                )}
              </View>
            </View>

            {/* Place Tag Chip */}
            {Boolean(currentStory.place_name && currentStory.place_id) && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  router.push(`/place/${currentStory.place_id}` as Href);
                }}
                accessibilityRole="button"
                accessibilityLabel={strings.stories.viewer.taggedPlace.replace(
                  '{name}',
                  currentStory.place_name || ''
                )}
                style={[
                  styles.placeChip,
                  {
                    backgroundColor: colors.storyScrim,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="location-sharp" size={13} color="#FFFFFF" />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.placeChipText,
                    {
                      color: colors.storyTextOnMedia,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {currentStory.place_name}
                </Text>
              </TouchableOpacity>
            )}

            {/* Actions: Mute / Menu / Close */}
            <View style={styles.headerRightActions}>
              {currentStory.media_type === 'video' && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setIsMuted(prev => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isMuted
                      ? strings.stories.viewer.unmuteVideoA11y
                      : strings.stories.viewer.muteVideoA11y
                  }
                  style={styles.iconActionBtn}
                >
                  <Ionicons
                    name={isMuted ? 'volume-mute' : 'volume-high'}
                    size={20}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleOpenMenu}
                accessibilityRole="button"
                accessibilityLabel={strings.stories.viewer.menuA11y}
                style={styles.iconActionBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleDismissViewer}
                accessibilityRole="button"
                accessibilityLabel={strings.stories.viewer.closeStoryA11y}
                style={styles.iconActionBtn}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Bottom Bar: Place Action Row, Caption Scrim and Viewers Button */}
        <View
          style={[
            styles.bottomOverlay,
            {
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
          pointerEvents="box-none"
        >
          {/* Action Row for stories that have a place_id */}
          {Boolean(currentStory.place_id) && (
            <View style={styles.placeActionRow} pointerEvents="box-none">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleVisitPlace}
                accessibilityRole="button"
                accessibilityLabel={strings.stories.owner.visitButton}
                style={[
                  styles.visitBtn,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="storefront-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text
                  style={[
                    styles.visitBtnText,
                    {
                      color: '#FFFFFF',
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.stories.owner.visitButton}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleDirections}
                disabled={isNavigating}
                accessibilityRole="button"
                accessibilityLabel={strings.stories.owner.directionsButton}
                style={[
                  styles.directionsBtn,
                  {
                    backgroundColor: colors.storyScrim,
                    borderRadius: radius.full,
                  },
                ]}
              >
                {isNavigating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                ) : (
                  <Ionicons name="navigate-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                )}
                <Text
                  style={[
                    styles.directionsBtnText,
                    {
                      color: colors.storyTextOnMedia,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.stories.owner.directionsButton}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {Boolean(currentStory.caption) && (
            <View
              style={[
                styles.captionScrim,
                {
                  backgroundColor: colors.storyScrim,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.captionText,
                  {
                    color: colors.storyTextOnMedia,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {currentStory.caption}
              </Text>
            </View>
          )}

          {/* Own Story: Seen by N */}
          {isMe && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsViewersOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={
                currentStory.view_count && currentStory.view_count > 0
                  ? strings.stories.viewer.seenBy.replace(
                    '{count}',
                    String(currentStory.view_count)
                  )
                  : strings.stories.viewer.noViewsYet
              }
              style={[
                styles.seenByButton,
                {
                  backgroundColor: colors.storyScrim,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Ionicons name="eye-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text
                style={[
                  styles.seenByText,
                  {
                    color: colors.storyTextOnMedia,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {currentStory.view_count && currentStory.view_count > 0
                  ? strings.stories.viewer.seenBy.replace(
                    '{count}',
                    String(currentStory.view_count)
                  )
                  : strings.stories.viewer.noViewsYet}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>

      {/* Viewers Sheet for Story Author */}
      {isMe && (
        <ViewersSheet
          visible={isViewersOpen}
          storyId={currentStory.story_id}
          totalViews={currentStory.view_count}
          onClose={() => setIsViewersOpen(false)}
        />
      )}

      {/* Report Story Sheet */}
      {currentStory && (
        <ReportSheet
          visible={isReportOpen}
          target={{
            targetType: 'story',
            targetId: currentStory.story_id,
            authorId: currentStory.user_id,
          }}
          onClose={() => setIsReportOpen(false)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  animatedCanvas: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  bufferingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 8,
  },
  headerAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorTextCol: {
    marginLeft: 8,
  },
  authorName: {
    maxWidth: 140,
  },
  authorTime: {
    marginTop: 1,
  },
  placeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 8,
    maxWidth: 120,
  },
  placeChipText: {
    marginLeft: 3,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 10,
  },
  captionScrim: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '92%',
    marginBottom: 10,
  },
  authorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  visitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  visitBtnText: {},
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  directionsBtnText: {},
  captionText: {
    textAlign: 'center',
  },
  seenByButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  seenByText: {},
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  retryBtn: {
    backgroundColor: '#F26B1D',
    paddingVertical: 10,
    paddingHorizontal: 24,
    marginBottom: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  closeFallbackBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  closeFallbackText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
});
