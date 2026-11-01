import React, { memo, useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/theme';

export type AvatarSize = 'sm' | 'md' | 'lg' | number;

export interface AvatarProps {
  url?: string | null;
  name?: string | null;
  size?: AvatarSize;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const SIZE_MAP = {
  sm: { dimension: 32, fontSize: 12 },
  md: { dimension: 48, fontSize: 16 },
  lg: { dimension: 80, fontSize: 26 },
};

export function getInitials(name?: string | null): string {
  if (!name) return 'F';
  const clean = name.trim();
  if (!clean) return 'F';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export const Avatar = memo(function Avatar({
  url,
  name,
  size = 'md',
  style,
  accessibilityLabel,
}: AvatarProps) {
  const { colors, typography } = useTheme();
  const [hasError, setHasError] = useState(false);

  let dimension = 48;
  let fontSize = 16;

  if (typeof size === 'number') {
    dimension = size;
    fontSize = Math.max(10, Math.round(size * 0.35));
  } else if (SIZE_MAP[size]) {
    dimension = SIZE_MAP[size].dimension;
    fontSize = SIZE_MAP[size].fontSize;
  }

  const initials = getInitials(name);
  const showImage = Boolean(url && !hasError);
  const label = accessibilityLabel || (name ? `${name} avatar` : 'Avatar');

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: colors.primaryMuted,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: url as string }}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            },
          ]}
          contentFit="cover"
          transition={200}
          onError={() => setHasError(true)}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            {
              color: colors.primary,
              fontFamily: typography.fontFamily.bold,
              fontSize,
            },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {},
  initials: {
    letterSpacing: 0.5,
    textAlign: 'center',
  },
});
