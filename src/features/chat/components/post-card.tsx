import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

interface PostCardProps {
  messageId?: string;
  postId: string | null;
  thumbnailUrl: string | null;
  mediaType: string | null;
  dishName: string | null;
  placeName: string | null;
  isMine?: boolean;
  onLongPress?: () => void;
}

export const PostCard = memo(function PostCard({
  messageId,
  postId,
  thumbnailUrl,
  mediaType,
  dishName,
  placeName,
  isMine = false,
  onLongPress,
}: PostCardProps) {
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();

  const isAvailable = Boolean(postId && (thumbnailUrl || dishName || placeName));

  if (!isAvailable) {
    return (
      <View
        style={[
          styles.unavailableContainer,
          {
            backgroundColor: isMine ? colors.chatBubbleMine : colors.surfaceSubtle,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
          },
        ]}
      >
        <Ionicons
          name="alert-circle-outline"
          size={18}
          color={isMine ? colors.chatBubbleMineText : colors.textMuted}
          style={{ marginRight: spacing.xs }}
        />
        <Text
          style={[
            styles.unavailableText,
            {
              color: isMine ? colors.chatBubbleMineText : colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.chat.postUnavailable}
        </Text>
      </View>
    );
  }

  const handlePress = () => {
    if (!postId) return;
    const cleanPostId = postId.trim();
    if (!cleanPostId) return;
    const targetRoute = `/post/${cleanPostId}` as const;

    if (__DEV__) {
      console.warn('[PostCard press]', {
        message_id: messageId ?? null,
        post_id: cleanPostId,
        route: targetRoute,
      });
    }

    router.push(targetRoute);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`Post: ${dishName || 'Dish'} at ${placeName || 'Restaurant'}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.thumbnailContainer}>
        {thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={[
              styles.thumbnail,
              {
                borderTopLeftRadius: radius.md,
                borderTopRightRadius: radius.md,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View
            style={[
              styles.placeholder,
              {
                borderTopLeftRadius: radius.md,
                borderTopRightRadius: radius.md,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
          >
            <Ionicons name="image-outline" size={32} color={colors.textMuted} />
          </View>
        )}

        {mediaType === 'video' && (
          <View
            style={[
              styles.playBadge,
              {
                backgroundColor: colors.scrim,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="play" size={14} color="#FFFFFF" />
          </View>
        )}
      </View>

      <View style={[styles.info, { padding: spacing.sm }]}>
        {Boolean(dishName) && (
          <Text
            numberOfLines={1}
            style={[
              styles.dishName,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {dishName}
          </Text>
        )}

        {Boolean(placeName) && (
          <View style={styles.placeRow}>
            <Ionicons
              name="location-sharp"
              size={12}
              color={colors.primary}
              style={{ marginRight: 2 }}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {placeName}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 220,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 4,
  },
  thumbnailContainer: {
    position: 'relative',
    width: '100%',
    height: 120,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {},
  dishName: {},
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  placeName: {
    flex: 1,
  },
  unavailableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 4,
  },
  unavailableText: {},
});

