import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ShareDestinationItem } from '../types';
import { GroupAvatar } from './group-avatar';

interface ShareTargetRowProps {
  item: ShareDestinationItem;
  isSelected: boolean;
  isSent?: boolean;
  errorMessage?: string | null;
  onToggleSelect: (item: ShareDestinationItem) => void;
  disabled?: boolean;
}

export const ShareTargetRow = memo(function ShareTargetRow({
  item,
  isSelected,
  isSent = false,
  errorMessage,
  onToggleSelect,
  disabled = false,
}: ShareTargetRowProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const isGroup = item.dest_kind === 'group';
  const displayName = isGroup
    ? item.title || strings.chat.defaultGroupTitle
    : item.display_name || item.username || 'User';

  const memberCountText = isGroup
    ? item.member_count === 1
      ? strings.chat.groupMembersCountOne
      : strings.chat.groupMembersCount.replace(
          '{count}',
          String(item.member_count ?? 0)
        )
    : null;

  const handlePress = () => {
    if (disabled || isSent) return;
    onToggleSelect(item);
  };

  return (
    <TouchableOpacity
      activeOpacity={isSent ? 1 : 0.7}
      onPress={handlePress}
      disabled={disabled || isSent}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected, disabled: disabled || isSent }}
      accessibilityLabel={`Select ${displayName}, ${isSelected ? 'selected' : 'not selected'}${isSent ? ', already sent' : ''}`}
      style={[
        styles.row,
        {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2,
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
          backgroundColor: colors.background,
        },
      ]}
    >
      {/* Avatar */}
      <View style={[styles.avatarContainer, { marginRight: spacing.md }]}>
        {isGroup ? (
          <GroupAvatar url={item.avatar_url} size={44} />
        ) : item.avatar_url ? (
          <Image
            source={{ uri: item.avatar_url }}
            style={[
              styles.avatar,
              {
                borderRadius: radius.full,
                backgroundColor: colors.surfaceSubtle,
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
                borderRadius: radius.full,
                backgroundColor: colors.primaryMuted,
              },
            ]}
          >
            <Ionicons name="person" size={20} color={colors.primary} />
          </View>
        )}
      </View>

      {/* Info Column */}
      <View style={styles.infoCol}>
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
          </Text>

          {!isGroup && item.is_verified && (
            <Ionicons
              name="checkmark-circle"
              size={14}
              color={colors.primary}
              style={{ marginLeft: 3 }}
            />
          )}

          {item.is_recent && (
            <View
              style={[
                styles.recentBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 2,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.recentText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs - 1,
                  },
                ]}
              >
                {strings.chat.recentBadge}
              </Text>
            </View>
          )}

          {isSent && (
            <View
              style={[
                styles.sentBadge,
                {
                  backgroundColor: colors.primaryMuted,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 2,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.sentText,
                  {
                    color: colors.primary,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs - 1,
                  },
                ]}
              >
                {strings.chat.sentBadge}
              </Text>
            </View>
          )}
        </View>

        {isGroup ? (
          <View style={styles.groupSubtitleRow}>
            <Ionicons
              name="people"
              size={13}
              color={colors.textMuted}
              style={{ marginRight: 4 }}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.usernameText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {memberCountText}
            </Text>
          </View>
        ) : (
          <Text
            numberOfLines={1}
            style={[
              styles.usernameText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            @{item.username}
          </Text>
        )}

        {Boolean(errorMessage) && (
          <Text
            numberOfLines={2}
            style={[
              styles.errorText,
              {
                color: colors.danger,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {errorMessage}
          </Text>
        )}
      </View>

      {/* Round Checkbox */}
      <View
        style={[
          styles.checkbox,
          {
            borderRadius: radius.full,
            borderColor: isSelected ? colors.primary : colors.border,
            backgroundColor: isSelected ? colors.primary : 'transparent',
          },
        ]}
      >
        {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {},
  avatar: {
    width: 44,
    height: 44,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  nameText: {
    maxWidth: '65%',
  },
  recentBadge: {
    paddingVertical: 1,
  },
  recentText: {},
  sentBadge: {
    paddingVertical: 1,
  },
  sentText: {},
  groupSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  usernameText: {
    marginTop: 1,
  },
  errorText: {},
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});
