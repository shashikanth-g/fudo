import React, { memo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export interface RatingStarsProps {
  rating: number;
  maxStars?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export const RatingStars = memo(function RatingStars({
  rating,
  maxStars = 5,
  size = 14,
  style,
}: RatingStarsProps) {
  const { colors, spacing } = useTheme();

  const stars = Array.from({ length: maxStars }, (_, index) => {
    const starValue = index + 1;
    if (rating >= starValue) {
      return 'star';
    } else if (rating >= starValue - 0.5) {
      return 'star-half';
    }
    return 'star-outline';
  });

  return (
    <View
      style={[styles.container, { gap: spacing.xs / 2 }, style]}
      accessibilityRole="text"
      accessibilityLabel={`${Number(rating).toFixed(1)} out of ${maxStars} stars`}
    >
      {stars.map((iconName, index) => (
        <Ionicons
          key={index}
          name={iconName}
          size={size}
          color={iconName === 'star-outline' ? colors.border : colors.primary}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
