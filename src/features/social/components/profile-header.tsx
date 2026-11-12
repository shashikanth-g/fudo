import React, { memo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/avatar';
import { strings } from '@/config';
import { useStartConversation } from '@/features/chat';
import { useShare } from '@/features/share';
import { useTheme } from '@/theme';
import { PublicProfileResult } from '../types';
import { FollowButton } from './follow-button';
import { StatItem } from './stat-item';

export interface ProfileHeaderProps {
  profile: PublicProfileResult;
  onPressFollowers: () => void;
  onPressFollowing: () => void;
}

export const ProfileHeader = memo(function ProfileHeader({
  profile,
  onPressFollowers,
  onPressFollowing,
}: ProfileHeaderProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { shareProfile } = useShare();
  const router = useRouter();
  const startConversationMutation = useStartConversation();
  const [isStartingChat, setIsStartingChat] = useState(false);

  const handleMessagePress = async () => {
    if (isStartingChat) return;
    setIsStartingChat(true);
    try {
      const conversationId = await startConversationMutation.mutateAsync(profile.id);
      router.push(`/conversation/${conversationId}` as Href);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    } finally {
      setIsStartingChat(false);
    }
  };

  const displayName = profile.display_name?.trim() || profile.username;
  const usernameHandle = `@${profile.username}`;
  const accountTypeLabel =
    profile.account_type === 'owner'
      ? strings.profile.accountTypes.owner
      : strings.profile.accountTypes.user;

  return (
    <View style={[styles.container, { paddingHorizontal: spacing.lg, paddingTop: spacing.md }]}>
      {/* 1. Avatar, Name & Account Type */}
      <View style={styles.topRow}>
        <Avatar
          url={profile.avatar_url}
          name={displayName}
          size="lg"
          accessibilityLabel={`${displayName} avatar`}
        />

        <View style={[styles.nameContainer, { marginLeft: spacing.lg }]}>
          <View style={styles.displayNameRow}>
            <Text
              style={[
                styles.displayName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.lg,
                },
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {profile.is_verified && (
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={colors.primary}
                style={{ marginLeft: spacing.xs }}
                accessibilityLabel={strings.profile.verifiedBadge}
              />
            )}
          </View>

          <Text
            style={[
              styles.username,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginTop: 1,
              },
            ]}
          >
            {usernameHandle}
          </Text>

          {/* Account Type Chip */}
          <View
            style={[
              styles.accountTypeChip,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.sm,
                paddingVertical: 2,
                marginTop: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.accountTypeText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {accountTypeLabel}
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Bio */}
      {Boolean(profile.bio) && (
        <Text
          style={[
            styles.bio,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: spacing.md,
            },
          ]}
        >
          {profile.bio}
        </Text>
      )}

      {/* 3. Follow / Following, Message & Share Action Buttons */}
      <View style={[styles.actionRow, { marginTop: spacing.md, gap: spacing.sm }]}>
        {!profile.is_me && (
          <FollowButton
            userId={profile.id}
            username={profile.username}
            isFollowing={profile.is_following}
            isMe={profile.is_me}
            size="md"
            style={{ flex: 1 }}
          />
        )}
        {!profile.is_me && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleMessagePress}
            disabled={isStartingChat}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.message}
            style={[
              styles.shareProfileButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.md,
                flex: 1,
              },
            ]}
          >
            {isStartingChat ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons
                  name="chatbubble-outline"
                  size={18}
                  color={colors.text}
                  style={{ marginRight: spacing.xs }}
                />
                <Text
                  style={[
                    styles.shareProfileText,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.chat.message}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => void shareProfile({ id: profile.id, username: profile.username })}
          accessibilityRole="button"
          accessibilityLabel={strings.share.shareProfile}
          style={[
            styles.shareProfileButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              flex: profile.is_me ? 1 : undefined,
            },
          ]}
        >
          <Ionicons
            name="share-outline"
            size={18}
            color={colors.text}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.shareProfileText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.share.shareProfile}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 4. Stats Row (Posts, Followers, Following, Yums) */}
      <View
        style={[
          styles.statsCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            marginTop: spacing.md,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.sm,
          },
        ]}
      >
        <StatItem
          value={profile.posts_count}
          label={strings.profile.stats.posts}
        />

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <StatItem
          value={profile.followers_count}
          label={strings.profile.stats.followers}
          onPress={onPressFollowers}
          accessibilityHint="View followers list"
        />

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <StatItem
          value={profile.following_count}
          label={strings.profile.stats.following}
          onPress={onPressFollowing}
          accessibilityHint="View following list"
        />

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <StatItem
          value={profile.total_yums}
          label={strings.profile.stats.likes}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameContainer: {
    flex: 1,
    alignItems: 'flex-start',
  },
  displayNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  displayName: {
    letterSpacing: 0.2,
  },
  username: {
    letterSpacing: 0.2,
  },
  accountTypeChip: {
    borderWidth: 1,
  },
  accountTypeText: {
    letterSpacing: 0.2,
  },
  bio: {
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  actionRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  fullWidthFollow: {
    width: '100%',
  },
  shareProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  shareProfileText: {},
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
});
