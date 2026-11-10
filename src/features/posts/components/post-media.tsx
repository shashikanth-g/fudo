import React, { memo, useCallback, useState } from 'react';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { PostMediaType } from '@/types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface PostMediaProps {
  mediaType: PostMediaType;
  mediaUrls: string[];
  thumbnailUrl?: string | null;
  aspectRatio?: number;
  style?: StyleProp<ViewStyle>;
  paused?: boolean;
}

export const PostMedia = memo(function PostMedia({
  mediaType,
  mediaUrls,
  thumbnailUrl,
  aspectRatio = 1,
  style,
  paused = false,
}: PostMediaProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  // Video Player setup
  const videoSource = mediaType === 'video' && mediaUrls.length > 0 ? mediaUrls[0] : null;

  const player = useVideoPlayer(videoSource, p => {
    p.loop = true;
    p.muted = true;
    if (!paused) {
      p.play();
    }
  });

  // Keep playback state synced with paused prop
  React.useEffect(() => {
    if (!player) return;
    if (paused) {
      player.pause();
    } else {
      player.play();
    }
  }, [paused, player]);

  const toggleSound = useCallback(() => {
    if (!player) return;
    const nextMuted = !player.muted;
    player.muted = nextMuted;
    setIsMuted(nextMuted);
  }, [player]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const index = Math.round(offsetX / SCREEN_WIDTH);
      if (index !== currentIndex && index >= 0 && index < mediaUrls.length) {
        setCurrentIndex(index);
      }
    },
    [currentIndex, mediaUrls.length]
  );

  if (mediaType === 'video') {
    return (
      <View
        style={[
          styles.container,
          { aspectRatio, backgroundColor: colors.surfaceSubtle },
          style,
        ]}
      >
        {player ? (
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={true}
          />
        ) : thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : null}

        {/* Floating Sound Toggle Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={toggleSound}
          accessibilityRole="button"
          accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
          style={[
            styles.soundButton,
            {
              backgroundColor: 'rgba(0, 0, 0, 0.6)',
              borderRadius: radius.full,
            },
          ]}
        >
          <Ionicons
            name={isMuted ? 'volume-mute' : 'volume-high'}
            size={18}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      </View>
    );
  }

  // Photo / Carousel
  if (mediaUrls.length === 1) {
    return (
      <View
        style={[
          styles.container,
          { aspectRatio, backgroundColor: colors.surfaceSubtle },
          style,
        ]}
      >
        <Image
          source={{ uri: mediaUrls[0] }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { aspectRatio, backgroundColor: colors.surfaceSubtle },
        style,
      ]}
    >
      <FlatList
        data={mediaUrls}
        keyExtractor={item => item}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        renderItem={({ item }) => (
          <View style={{ width: SCREEN_WIDTH, height: '100%' }}>
            <Image
              source={{ uri: item }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={200}
            />
          </View>
        )}
      />

      {/* Counter badge: e.g. 1/3 */}
      {mediaUrls.length > 1 && (
        <View
          style={[
            styles.counterBadge,
            {
              backgroundColor: 'rgba(0, 0, 0, 0.65)',
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm,
              paddingVertical: 3,
            },
          ]}
        >
          <Text
            style={[
              styles.counterText,
              {
                color: '#FFFFFF',
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {`${currentIndex + 1}/${mediaUrls.length}`}
          </Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  soundButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  counterText: {
    letterSpacing: 0.5,
  },
});
