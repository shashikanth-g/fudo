import React, { memo } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PRICE_TIER_LABELS, strings } from '@/config';
import { useTheme } from '@/theme';
import { PlaceDishWithDetails } from '@/types/database';

export interface DishRowProps {
  dish: PlaceDishWithDetails;
  onDelete: (dishId: string, dishName: string) => void;
  isDeleting?: boolean;
}

export const DishRow = memo(function DishRow({
  dish,
  onDelete,
  isDeleting = false,
}: DishRowProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const priceLabel = dish.price_tier ? PRICE_TIER_LABELS[dish.price_tier] : null;

  const handleDeletePress = () => {
    Alert.alert(
      strings.owner.manage.dishes.deleteConfirmTitle,
      strings.owner.manage.dishes.deleteConfirmMessage.replace('{name}', dish.name),
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.owner.manage.dishes.deleteAction,
          style: 'destructive',
          onPress: () => onDelete(dish.dish_id, dish.name),
        },
      ]
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          marginBottom: spacing.sm,
        },
      ]}
    >
      <View style={styles.leftContent}>
        {/* Dish Name & Popular Tag */}
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.nameText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
            numberOfLines={1}
          >
            {dish.name}
          </Text>

          {dish.is_popular ? (
            <View
              style={[
                styles.popularBadge,
                {
                  backgroundColor: 'rgba(230, 81, 0, 0.12)',
                  borderColor: 'rgba(230, 81, 0, 0.3)',
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 2,
                  paddingVertical: 1,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              <Text
                style={[
                  styles.popularText,
                  {
                    color: '#E65100',
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: 10,
                  },
                ]}
              >
                {strings.owner.manage.dishes.popularBadge}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Price Tier Label */}
        {priceLabel ? (
          <Text
            style={[
              styles.priceText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {priceLabel}
          </Text>
        ) : null}
      </View>

      {/* Delete Action */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleDeletePress}
        disabled={isDeleting}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${dish.name}`}
        style={[
          styles.deleteButton,
          {
            padding: spacing.xs + 2,
            borderRadius: radius.sm,
          },
        ]}
      >
        {isDeleting ? (
          <ActivityIndicator size="small" color={colors.danger} />
        ) : (
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={20}
            color={colors.danger}
          />
        )}
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  leftContent: {
    flex: 1,
    marginRight: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    flexShrink: 1,
  },
  popularBadge: {
    borderWidth: 1,
  },
  popularText: {
    textTransform: 'uppercase',
  },
  priceText: {},
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: 44,
  },
});
