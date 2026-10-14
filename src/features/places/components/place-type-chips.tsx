import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PLACE_TYPE_LABELS } from '@/config';
import { useTheme } from '@/theme';
import { PlaceType } from '@/types/database';

export interface PlaceTypeChipsProps {
  selected: PlaceType | null;
  onSelect: (type: PlaceType) => void;
  error?: string | null;
}

const PLACE_TYPES: readonly PlaceType[] = [
  'street_food',
  'restaurant',
  'cafe',
  'resto_bar',
  'bakery_desserts',
  'beverages',
  'fast_food',
] as const;

export const PlaceTypeChips = memo(function PlaceTypeChips({
  selected,
  onSelect,
  error,
}: PlaceTypeChipsProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.chipsRow}>
        {PLACE_TYPES.map(type => {
          const isSelected = selected === type;
          const label = PLACE_TYPE_LABELS[type] || type;

          return (
            <TouchableOpacity
              key={type}
              activeOpacity={0.8}
              onPress={() => onSelect(type)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Select place type ${label}`}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  marginRight: spacing.sm,
                  marginBottom: spacing.sm,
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
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {error ? (
        <Text
          style={[
            styles.errorText,
            {
              color: colors.danger,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginTop: 2,
            },
          ]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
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
  errorText: {},
});
