import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { GroupCandidateItem } from '../types';

interface CandidateRowProps {
  item: GroupCandidateItem;
  isSelected: boolean;
  onToggle: (item: GroupCandidateItem) => void;
  disabled?: boolean;
}

export const CandidateRow = memo(function CandidateRow({
  item,
  isSelected,
  onToggle,
  disabled = false,
}: CandidateRowProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const displayName = item.display_name || item.username;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onToggle(item)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected, disabled }}
      accessibilityLabel={`Select ${displayName}`}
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

      {/* Profile Info */}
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
        {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
      </View>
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
    marginRight: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    maxWidth: 220,
  },
  handleText: {
    marginTop: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

