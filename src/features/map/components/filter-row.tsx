import React, { memo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface FilterRowProps {
  openNow: boolean;
  onToggleOpenNow: () => void;
  selectedTiersCount: number;
  onPressPrice: () => void;
  activeCount: number;
  onPressFilters: () => void;
}

export const FilterRow = memo(function FilterRow({
  openNow,
  onToggleOpenNow,
  selectedTiersCount,
  onPressPrice,
  activeCount,
  onPressFilters,
}: FilterRowProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingHorizontal: spacing.md },
        ]}
      >
        {/* 1. Open Now Toggle Chip */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onToggleOpenNow}
          accessibilityRole="button"
          accessibilityState={{ selected: openNow }}
          accessibilityLabel={`${strings.map.openNowChip} toggle`}
          style={[
            styles.chip,
            {
              backgroundColor: openNow ? colors.primaryMuted : colors.surface,
              borderColor: openNow ? colors.primary : colors.border,
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm + 2,
              paddingVertical: spacing.xs,
              marginRight: spacing.sm,
            },
          ]}
        >
          <Ionicons
            name={openNow ? 'time' : 'time-outline'}
            size={14}
            color={openNow ? colors.primary : colors.textMuted}
            style={{ marginRight: 4 }}
          />
          <Text
            style={[
              styles.chipText,
              {
                color: openNow ? colors.primary : colors.text,
                fontFamily: openNow
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.map.openNowChip}
          </Text>
        </TouchableOpacity>

        {/* 2. Price Chip */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressPrice}
          accessibilityRole="button"
          accessibilityLabel={`Filter by price. ${
            selectedTiersCount > 0 ? `${selectedTiersCount} selected` : 'None selected'
          }`}
          style={[
            styles.chip,
            {
              backgroundColor: selectedTiersCount > 0 ? colors.primaryMuted : colors.surface,
              borderColor: selectedTiersCount > 0 ? colors.primary : colors.border,
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm + 2,
              paddingVertical: spacing.xs,
              marginRight: spacing.sm,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              {
                color: selectedTiersCount > 0 ? colors.primary : colors.text,
                fontFamily: selectedTiersCount > 0
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
                marginRight: 2,
              },
            ]}
          >
            {selectedTiersCount > 0
              ? `${strings.map.priceChip} (${selectedTiersCount})`
              : strings.map.priceChip}
          </Text>
          <Ionicons
            name="chevron-down"
            size={12}
            color={selectedTiersCount > 0 ? colors.primary : colors.textMuted}
          />
        </TouchableOpacity>

        {/* 3. Filters Button with Count Badge */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressFilters}
          accessibilityRole="button"
          accessibilityLabel={`Open all filters. ${
            activeCount > 0 ? `${activeCount} active filters` : ''
          }`}
          style={[
            styles.chip,
            styles.filtersButton,
            {
              backgroundColor: activeCount > 0 ? colors.primaryMuted : colors.surface,
              borderColor: activeCount > 0 ? colors.primary : colors.border,
              borderRadius: radius.full,
              paddingHorizontal: spacing.sm + 4,
              paddingVertical: spacing.xs,
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={14}
            color={activeCount > 0 ? colors.primary : colors.text}
            style={{ marginRight: 4 }}
          />
          <Text
            style={[
              styles.chipText,
              {
                color: activeCount > 0 ? colors.primary : colors.text,
                fontFamily: activeCount > 0
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.map.filtersButton}
          </Text>

          {activeCount > 0 && (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  marginLeft: 4,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: colors.surface,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: 10,
                  },
                ]}
              >
                {activeCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  scrollContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  chipText: {},
  filtersButton: {},
  badge: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    lineHeight: 12,
  },
});
