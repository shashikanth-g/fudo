import React, { memo, useCallback } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
  maxStars?: number;
  size?: number;
  clearable?: boolean;
  showRatingLabel?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const StarRatingInput = memo(function StarRatingInput({
  value,
  onChange,
  maxStars = 5,
  size = 28,
  clearable = false,
  showRatingLabel = false,
  style,
}: StarRatingInputProps) {
  const { colors, spacing, typography } = useTheme();

  const handleStarPress = useCallback(
    (starIndex: number) => {
      if (clearable && value === starIndex) {
        onChange(0);
      } else {
        onChange(starIndex);
      }
    },
    [clearable, onChange, value]
  );

  const currentLabel =
    value > 0
      ? strings.reviews.ratingLabels[value as 1 | 2 | 3 | 4 | 5]
      : showRatingLabel
      ? strings.reviews.tapToRate
      : null;

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.starsRow, { gap: spacing.xs }]}>
        {Array.from({ length: maxStars }, (_, i) => {
          const starIndex = i + 1;
          const isFilled = value >= starIndex;
          const starLabel =
            strings.reviews.ratingLabels[starIndex as 1 | 2 | 3 | 4 | 5];

          return (
            <TouchableOpacity
              key={starIndex}
              activeOpacity={0.7}
              onPress={() => handleStarPress(starIndex)}
              accessibilityRole="button"
              accessibilityLabel={`${starIndex} star${starIndex > 1 ? 's' : ''}, ${starLabel}`}
              accessibilityState={{ selected: isFilled }}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              style={styles.starButton}
            >
              <Ionicons
                name={isFilled ? 'star' : 'star-outline'}
                size={size}
                color={isFilled ? colors.primary : colors.border}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {showRatingLabel && currentLabel ? (
        <Text
          style={[
            styles.label,
            {
              color: value > 0 ? colors.text : colors.textMuted,
              fontFamily: value > 0
                ? typography.fontFamily.semiBold
                : typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: spacing.xs,
            },
          ]}
        >
          {currentLabel}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starButton: {
    padding: 2,
  },
  label: {
    textAlign: 'center',
  },
});
