import React, { memo, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export type GroupAvatarSize = 'sm' | 'md' | 'lg' | number;

const SIZE_MAP: Record<'sm' | 'md' | 'lg', number> = {
  sm: 32,
  md: 48,
  lg: 80,
};

export interface GroupAvatarProps {
  url?: string | null;
  size?: GroupAvatarSize;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export const GroupAvatar = memo(function GroupAvatar({
  url,
  size = 'md',
  style,
  accessibilityLabel = strings.chat.groupPhoto,
}: GroupAvatarProps) {
  const { colors, radius } = useTheme();
  const [hasError, setHasError] = useState(false);

  const dimension = typeof size === 'number' ? size : SIZE_MAP[size] ?? 48;
  const iconSize = Math.round(dimension * 0.52);

  const showImage = Boolean(url) && !hasError;

  return (
    <View
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: radius.full,
          backgroundColor: colors.primaryMuted,
          overflow: 'hidden',
        },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {showImage ? (
        <Image
          source={{ uri: url! }}
          style={{ width: dimension, height: dimension, borderRadius: radius.full }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          onError={() => setHasError(true)}
        />
      ) : (
        <Ionicons name="people" size={iconSize} color={colors.primary} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
