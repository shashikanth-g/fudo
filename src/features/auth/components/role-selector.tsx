import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config/strings';
import { useTheme } from '@/theme';
import { AccountType } from '@/types/database';

interface RoleSelectorProps {
  selectedRole: AccountType;
  onSelectRole: (role: AccountType) => void;
}

export function RoleSelector({ selectedRole, onSelectRole }: RoleSelectorProps) {
  const { colors, spacing, radius, typography } = useTheme();

  const isUserSelected = selectedRole === 'user';
  const isOwnerSelected = selectedRole === 'owner';

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.label,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.sm,
            marginBottom: spacing.sm,
          },
        ]}
      >
        {strings.auth.signUp.roleLabel}
      </Text>

      <View style={styles.cardsRow}>
        {/* Food Lover Card */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onSelectRole('user')}
          accessibilityRole="radio"
          accessibilityState={{ selected: isUserSelected }}
          accessibilityLabel={strings.auth.signUp.roleUserTitle}
          style={[
            styles.card,
            {
              backgroundColor: isUserSelected ? colors.primaryMuted : colors.surface,
              borderColor: isUserSelected ? colors.primary : colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: isUserSelected ? colors.primary : colors.surfaceSubtle,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <Ionicons
                name="heart"
                size={18}
                color={isUserSelected ? '#FFFFFF' : colors.textMuted}
              />
            </View>
            <View
              style={[
                styles.radioIndicator,
                {
                  borderColor: isUserSelected ? colors.primary : colors.border,
                  backgroundColor: isUserSelected ? colors.primary : 'transparent',
                },
              ]}
            />
          </View>

          <Text
            style={[
              styles.cardTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.auth.signUp.roleUserTitle}
          </Text>

          <Text
            style={[
              styles.cardDescription,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginTop: spacing.xs,
              },
            ]}
          >
            {strings.auth.signUp.roleUserDescription}
          </Text>
        </TouchableOpacity>

        {/* Place Owner Card */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onSelectRole('owner')}
          accessibilityRole="radio"
          accessibilityState={{ selected: isOwnerSelected }}
          accessibilityLabel={strings.auth.signUp.roleOwnerTitle}
          style={[
            styles.card,
            {
              backgroundColor: isOwnerSelected ? colors.primaryMuted : colors.surface,
              borderColor: isOwnerSelected ? colors.primary : colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: isOwnerSelected ? colors.primary : colors.surfaceSubtle,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <Ionicons
                name="storefront"
                size={18}
                color={isOwnerSelected ? '#FFFFFF' : colors.textMuted}
              />
            </View>
            <View
              style={[
                styles.radioIndicator,
                {
                  borderColor: isOwnerSelected ? colors.primary : colors.border,
                  backgroundColor: isOwnerSelected ? colors.primary : 'transparent',
                },
              ]}
            />
          </View>

          <Text
            style={[
              styles.cardTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.auth.signUp.roleOwnerTitle}
          </Text>

          <Text
            style={[
              styles.cardDescription,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginTop: spacing.xs,
              },
            ]}
          >
            {strings.auth.signUp.roleOwnerDescription}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 20,
  },
  label: {
    letterSpacing: 0.1,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    borderWidth: 1.5,
    minHeight: 120,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconBadge: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioIndicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  cardTitle: {
    letterSpacing: 0.1,
  },
  cardDescription: {},
});
