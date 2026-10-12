import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export function PlaceCardSkeleton() {
  const { colors, radius, spacing } = useTheme();
  const [opacityAnim] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 0.85,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    return () => {
      pulse.stop();
    };
  }, [opacityAnim]);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.imagePlaceholder,
          {
            backgroundColor: colors.surfaceSubtle,
            borderRadius: radius.md,
            opacity: opacityAnim,
          },
        ]}
      />
      <View style={[styles.content, { marginLeft: spacing.md }]}>
        <Animated.View
          style={[
            styles.titleLine,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              opacity: opacityAnim,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.subLine,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginTop: spacing.xs,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.pillLine,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginTop: spacing.sm,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginBottom: 12,
  },
  imagePlaceholder: {
    width: 96,
    height: 96,
  },
  content: {
    flex: 1,
  },
  titleLine: {
    width: '75%',
    height: 18,
  },
  subLine: {
    width: '50%',
    height: 14,
  },
  pillLine: {
    width: '35%',
    height: 16,
  },
});
