import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { GroupMemberItem } from '../types';

interface GroupMemberRowProps {
  item: GroupMemberItem;
  canManage: boolean;
  onPress: (item: GroupMemberItem) => void;
  onOpenMenu?: (item: GroupMemberItem) => void;
}

export const GroupMemberRow = memo(function GroupMemberRow({
  item,
  canManage,
  onPress,
  onOpenMenu,
}: GroupMemberRowProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const displayName = item.display_name || item.username;
  const isAdmin = item.role === 'admin';
  const showMenuButton = canManage && !item.is_me && Boolean(onOpenMenu);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={`View ${displayName}'s profile`}
      style={[
        styles.container,
        {
          paddingVertical: spacing.sm + 2,
          paddingHorizontal: spacing.md,
          backgroundColor: colors.background,
        },
      ]}
    >
      {/* Avatar */}
      {item.avatar_url ? (
        <Image
          source={{ uri: item.avatar_url }}
          style={[
            styles.avatar,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
            },
          ]}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View
          style={[
            styles.avatarPlaceholder,
            {
              backgroundColor: colors.primaryMuted,
              borderRadius: radius.full,
            },
          ]}
        >
          <Ionicons name="person" size={20} color={colors.primary} />
        </View>
      )}

      {/* Info */}
      <View style={styles.textContainer}>
        <View style={styles.nameRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.nameText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {displayName}
            {item.is_me ? ' (You)' : ''}
          </Text>
          {item.is_verified && (
            <Ionicons
              name="checkmark-circle"
              size={14}
              color={colors.primary}
              style={{ marginLeft: 3 }}
            />
          )}
        </View>

        <Text
          numberOfLines={1}
          style={[
            styles.handleText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
            },
          ]}
        >
          @{item.username}
        </Text>
      </View>

      {/* Admin badge */}
      {isAdmin && (
        <View
          style={[
            styles.adminBadge,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.xs + 2,
              paddingVertical: 2,
              marginRight: showMenuButton ? spacing.xs : 0,
            },
          ]}
        >
          <Text
            style={[
              styles.adminBadgeText,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.chat.adminBadge}
          </Text>
        </View>
      )}

      {/* Admin menu action */}
      {showMenuButton && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => onOpenMenu?.(item)}
          accessibilityRole="button"
          accessibilityLabel={`Manage ${displayName}`}
          style={[styles.menuButton, { padding: spacing.xs }]}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    maxWidth: 200,
  },
  handleText: {
    marginTop: 1,
  },
  adminBadge: {
    borderWidth: 1,
  },
  adminBadgeText: {},
  menuButton: {},
});

