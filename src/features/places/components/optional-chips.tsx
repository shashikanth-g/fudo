import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DIET_OPTIONS, PRICE_TIER_LABELS } from '@/config';
import { useTheme } from '@/theme';
import { DietType, PriceTier } from '@/types/database';

export interface PriceTierChipsProps {
  selected: PriceTier | null;
  onSelect: (tier: PriceTier | null) => void;
}

const PRICE_TIERS: readonly PriceTier[] = [1, 2, 3, 4, 5] as const;

export const PriceTierChips = memo(function PriceTierChips({
  selected,
  onSelect,
}: PriceTierChipsProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View style={styles.chipsRow}>
      {PRICE_TIERS.map(tier => {
        const isSelected = selected === tier;
        const label = PRICE_TIER_LABELS[tier];

        return (
          <TouchableOpacity
            key={tier}
            activeOpacity={0.8}
            onPress={() => onSelect(isSelected ? null : tier)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`Price range ${label}`}
            style={[
              styles.chip,
              {
                backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                borderColor: isSelected ? colors.primary : colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                marginRight: spacing.sm,
                marginBottom: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: isSelected ? '#FFFFFF' : colors.text,
                  fontFamily: isSelected
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

export interface DietTypeChipsProps {
  selected: DietType | null;
  onSelect: (diet: DietType | null) => void;
}

export const DietTypeChips = memo(function DietTypeChips({
  selected,
  onSelect,
}: DietTypeChipsProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View style={styles.chipsRow}>
      {DIET_OPTIONS.map(opt => {
        const isSelected = selected === opt.id;

        return (
          <TouchableOpacity
            key={opt.id}
            activeOpacity={0.8}
            onPress={() => onSelect(isSelected ? null : (opt.id as DietType))}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`Dietary option ${opt.label}`}
            style={[
              styles.chip,
              {
                backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                borderColor: isSelected ? colors.primary : colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                marginRight: spacing.sm,
                marginBottom: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: isSelected ? '#FFFFFF' : colors.text,
                  fontFamily: isSelected
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {},
});
