import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedControlOption<T>[];
  selected: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string>({
  options,
  selected,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.border,
          borderRadius: radius.full,
          padding: 4,
        },
        style,
      ]}
    >
      {options.map(option => {
        const isSelected = option.value === selected;

        return (
          <TouchableOpacity
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            activeOpacity={0.75}
            style={[
              styles.segment,
              {
                borderRadius: radius.full,
                paddingVertical: spacing.xs,
                paddingHorizontal: spacing.md,
                backgroundColor: isSelected ? colors.surface : 'transparent',
                shadowColor: isSelected ? '#000000' : 'transparent',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: isSelected ? 0.08 : 0,
                shadowRadius: 2,
                elevation: isSelected ? 2 : 0,
              },
            ]}
          >
            {option.icon ? (
              <View style={styles.iconWrapper}>{option.icon}</View>
            ) : null}
            <Text
              style={[
                styles.label,
                {
                  color: isSelected ? colors.text : colors.textMuted,
                  fontFamily: isSelected
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    marginRight: 6,
  },
  label: {
    textAlign: 'center',
  },
});
