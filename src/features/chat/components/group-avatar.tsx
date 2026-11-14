import React, { memo } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

interface GroupAvatarProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export const GroupAvatar = memo(function GroupAvatar({ size = 48, style }: GroupAvatarProps) {
  const { colors, radius } = useTheme();
  const iconSize = Math.round(size * 0.52);

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius.full,
          backgroundColor: colors.primaryMuted,
        },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel="Group conversation"
    >
      <Ionicons name="people" size={iconSize} color={colors.primary} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
