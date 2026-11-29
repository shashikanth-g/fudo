import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { PlaceTopPostRow } from '../types';

interface TopPostRowProps {
  post: PlaceTopPostRow;
}

export const TopPostRow = memo(function TopPostRow({ post }: TopPostRowProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const title = post.dish_name || post.caption || 'Community Post';
  const author = post.author_username ? `@${post.author_username}` : '';
  const engagementText = strings.owner.insights.topPosts.engagement
    .replace('{yums}', String(post.yums_in_period || 0))
    .replace('{comments}', String(post.comments_in_period || 0));

  const a11yLabel = `${title}, by ${author}, ${engagementText}`;

  const handlePress = () => {
    router.push(`/post/${post.post_id}` as Href);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.sm + 2,
        },
      ]}
    >
      {/* Thumbnail */}
      <View
        style={[
          styles.thumbnailWrapper,
          {
            backgroundColor: colors.surfaceSubtle,
            borderRadius: radius.sm,
          },
        ]}
      >
        {post.thumbnail_url ? (
          <Image
            source={{ uri: post.thumbnail_url }}
            style={[styles.thumbnail, { borderRadius: radius.sm }]}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View style={styles.thumbnailFallback}>
            <Ionicons name="images-outline" size={20} color={colors.textMuted} />
          </View>
        )}
      </View>

      {/* Info Column */}
      <View style={[styles.infoColumn, { marginLeft: spacing.sm + 2 }]}>
        <Text
          numberOfLines={1}
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {title}
        </Text>

        {Boolean(author) && (
          <Text
            numberOfLines={1}
            style={[
              styles.author,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {author}
          </Text>
        )}

        {/* Engagement in Period */}
        <View style={[styles.engagementRow, { marginTop: spacing.xs }]}>
          <Ionicons
            name="flame"
            size={13}
            color={colors.primary}
            style={{ marginRight: 3 }}
          />
          <Text
            style={[
              styles.engagementText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {engagementText}
          </Text>
        </View>
      </View>

      <Ionicons
        name="chevron-forward"
        size={16}
        color={colors.textMuted}
        style={{ marginLeft: spacing.xs }}
      />
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  thumbnailWrapper: {
    width: 54,
    height: 54,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  thumbnailFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {},
  author: {},
  engagementRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  engagementText: {},
});
