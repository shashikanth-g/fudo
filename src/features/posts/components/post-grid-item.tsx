import React, { memo } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { UserPostItem } from '@/types/database';
import { useTheme } from '@/theme';
import { PostWithPlace } from '../types';

export type PostGridItemData = PostWithPlace | UserPostItem;

export interface PostGridItemProps {
  post: PostGridItemData;
  onPress: (post: PostGridItemData) => void;
  size?: number;
}

export const PostGridItem = memo(function PostGridItem({
  post,
  onPress,
  size,
}: PostGridItemProps) {
  const { colors, radius } = useTheme();

  const imageUrl =
    post.media_type === 'video'
      ? post.thumbnail_url || post.media_urls[0]
      : post.media_urls[0];

  const placeName = 'place_name' in post ? post.place_name : post.places?.name;
  const accessibilityLabel = placeName ? `Post about ${placeName}` : 'Food post';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(post)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        size ? { width: size, height: size } : styles.flexCell,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.background },
      ]}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.placeholder, { backgroundColor: colors.surfaceSubtle }]}>
          <Ionicons name="image-outline" size={24} color={colors.textMuted} />
        </View>
      )}

      {post.media_type === 'video' && (
        <View
          style={[
            styles.videoBadge,
            {
              backgroundColor: 'rgba(0, 0, 0, 0.6)',
              borderRadius: radius.full,
            },
          ]}
        >
          <Ionicons name="play" size={14} color="#FFFFFF" />
        </View>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    aspectRatio: 1,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  flexCell: {
    flex: 1 / 3,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
