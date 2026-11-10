import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { CravesFeedItem } from '../types';
import { useSharedSound } from '../utils/sound-store';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ActiveVideoPlayerProps {
  videoUri: string;
  isMuted: boolean;
  isPlaybackAllowed: boolean;
}

/**
 * Inner component that mounts the expo-video player ONLY when the feed item is active.
 * Automatically released and cleaned up when unmounted.
 */
function ActiveVideoPlayer({
  videoUri,
  isMuted,
  isPlaybackAllowed,
}: ActiveVideoPlayerProps) {
  const { colors, radius } = useTheme();
  const [isUserPaused, setIsUserPaused] = useState(false);

  const player = useVideoPlayer(videoUri, p => {
    p.loop = true;
    p.muted = isMuted;
    if (isPlaybackAllowed && !isUserPaused) {
      p.play();
    }
  });

  const playerRef = useRef(player);

  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  useEffect(() => {
    playerRef.current.muted = isMuted;
  }, [isMuted]);

  useEffect(() => {
    if (isPlaybackAllowed && !isUserPaused) {
      playerRef.current.play();
    } else {
      playerRef.current.pause();
    }
  }, [isPlaybackAllowed, isUserPaused]);

  const handleTogglePlay = useCallback(() => {
    setIsUserPaused(prev => !prev);
  }, []);

  return (
    <TouchableWithoutFeedback
      onPress={handleTogglePlay}
      accessibilityRole="button"
      accessibilityLabel={!isUserPaused ? strings.craves.pause : strings.craves.play}
    >
      <View style={StyleSheet.absoluteFill}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
        />
        {isUserPaused && (
          <View
            pointerEvents="none"
            style={[
              styles.pauseOverlay,
              {
                backgroundColor: colors.scrimSubtle,
                borderRadius: radius.full,
                width: 60,
                height: 60,
              },
            ]}
          >
            <Ionicons name="play" size={32} color={colors.mediaText} />
          </View>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
}

export interface FeedMediaProps {
  item: CravesFeedItem;
  isActive: boolean;
  isPlaybackAllowed: boolean;
  itemHeight: number;
  onOpenPost: (postId: string) => void;
}

export const FeedMedia = memo(function FeedMedia({
  item,
  isActive,
  isPlaybackAllowed,
  itemHeight,
  onOpenPost,
}: FeedMediaProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { isMuted, toggleMute } = useSharedSound();
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const handlePhotoScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / SCREEN_WIDTH);
      if (index !== activePhotoIndex && index >= 0 && index < item.media_urls.length) {
        setActivePhotoIndex(index);
      }
    },
    [activePhotoIndex, item.media_urls.length]
  );

  const isVideo = item.media_type === 'video';
  const thumbnailUrl = item.thumbnail_url || item.media_urls[0];

  return (
    <View style={[styles.container, { height: itemHeight }]}>
      {isVideo ? (
        <>
          {/* Active video player or static thumbnail placeholder */}
          {isActive ? (
            <ActiveVideoPlayer
              videoUri={item.media_urls[0]}
              isMuted={isMuted}
              isPlaybackAllowed={isPlaybackAllowed}
            />
          ) : (
            <Image
              source={{ uri: thumbnailUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={200}
            />
          )}

          {/* Sound Mute/Unmute Toggle Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleMute}
            accessibilityRole="button"
            accessibilityLabel={isMuted ? strings.craves.unmute : strings.craves.mute}
            style={[
              styles.muteButton,
              {
                backgroundColor: colors.mediaActionBg,
                borderRadius: radius.full,
                padding: spacing.xs + 2,
              },
            ]}
          >
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={18}
              color={colors.mediaText}
            />
          </TouchableOpacity>
        </>
      ) : (
        /* Photo post: horizontal pager with dot indicator */
        <View style={StyleSheet.absoluteFill}>
          {item.media_urls.length === 1 ? (
            <TouchableWithoutFeedback
              onPress={() => onOpenPost(item.post_id)}
              accessibilityRole="button"
              accessibilityLabel={item.place_name}
            >
              <Image
                source={{ uri: item.media_urls[0] }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
              />
            </TouchableWithoutFeedback>
          ) : (
            <>
              <FlatList
                data={item.media_urls}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(_, index) => `${item.post_id}-photo-${index}`}
                onMomentumScrollEnd={handlePhotoScroll}
                renderItem={({ item: photoUri }) => (
                  <TouchableWithoutFeedback
                    onPress={() => onOpenPost(item.post_id)}
                    accessibilityRole="button"
                    accessibilityLabel={item.place_name}
                  >
                    <Image
                      source={{ uri: photoUri }}
                      style={{ width: SCREEN_WIDTH, height: itemHeight }}
                      contentFit="cover"
                      transition={200}
                    />
                  </TouchableWithoutFeedback>
                )}
              />

              {/* Dots indicator */}
              <View
                pointerEvents="none"
                style={[styles.dotsContainer, { bottom: spacing.xl * 4 }]}
              >
                {item.media_urls.map((_, index) => {
                  const isCurrent = index === activePhotoIndex;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.dot,
                        {
                          backgroundColor: isCurrent ? colors.mediaText : colors.mediaTextMuted,
                          width: isCurrent ? 14 : 6,
                          height: 6,
                          borderRadius: radius.full,
                          marginHorizontal: 3,
                          opacity: isCurrent ? 1 : 0.6,
                        },
                      ]}
                    />
                  );
                })}
              </View>

              {/* Numerical page badge on top right */}
              <View
                style={[
                  styles.pageBadge,
                  {
                    backgroundColor: colors.mediaActionBg,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pageBadgeText,
                    {
                      color: colors.mediaText,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {`${activePhotoIndex + 1}/${item.media_urls.length}`}
                </Text>
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  pauseOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -30 }, { translateY: -30 }],
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  muteButton: {
    position: 'absolute',
    top: 72,
    right: 16,
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  dot: {},
  pageBadge: {
    position: 'absolute',
    top: 72,
    right: 16,
    zIndex: 20,
  },
  pageBadgeText: {
    letterSpacing: 0.5,
  },
});
