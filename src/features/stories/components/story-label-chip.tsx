import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getStoryLabelConfig, strings } from '@/config';
import { useTheme } from '@/theme';
import { StoryLabel } from '../types';

export interface StoryLabelChipProps {
  label: StoryLabel | string;
  size?: 'sm' | 'md';
}

export const StoryLabelChip = memo(function StoryLabelChip({
  label,
  size = 'md',
}: StoryLabelChipProps) {
  const { isDark, radius, typography } = useTheme();
  const config = getStoryLabelConfig(label);

  if (!config) return null;

  const colorTokens = isDark ? config.colors.dark : config.colors.light;
  const isSm = size === 'sm';
  const labelText = strings.stories.owner.labels[config.id] ?? config.id;

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={labelText}
      style={[
        styles.chip,
        {
          backgroundColor: colorTokens.bg,
          borderColor: colorTokens.border,
          borderRadius: radius.full,
          paddingHorizontal: isSm ? 6 : 8,
          paddingVertical: isSm ? 2 : 4,
        },
      ]}
    >
      <Ionicons
        name={config.icon}
        size={isSm ? 10 : 13}
        color={colorTokens.text}
        style={{ marginRight: isSm ? 3 : 5 }}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          {
            color: colorTokens.text,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: isSm ? typography.sizes.xs - 2 : typography.sizes.xs,
          },
        ]}
      >
        {labelText}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  text: {
    letterSpacing: 0.2,
  },
});
