import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ShareTargetItem } from '../types';

interface ShareTargetRowProps {
  item: ShareTargetItem;
  isSelected: boolean;
  isSent?: boolean;
  errorMessage?: string | null;
  onToggleSelect: (userId: string) => void;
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

  const displayName = item.display_name || item.username;
  const username = item.username;

  const handlePress = () => {
    if (disabled || isSent) return;
    onToggleSelect(item.user_id);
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
        {item.avatar_url ? (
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

          {item.is_verified && (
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
          @{username}
        </Text>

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

