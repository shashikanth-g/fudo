import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export function PlaceProfileSkeleton() {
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
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top cover image skeleton */}
      <Animated.View
        style={[
          styles.coverSkeleton,
          {
            backgroundColor: colors.surfaceSubtle,
            opacity: opacityAnim,
          },
        ]}
      />

      <View style={[styles.contentPadding, { padding: spacing.lg }]}>
        {/* Title skeleton */}
        <Animated.View
          style={[
            styles.titleSkeleton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginBottom: spacing.sm,
            },
          ]}
        />

        {/* Rating row skeleton */}
        <Animated.View
          style={[
            styles.ratingRowSkeleton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginBottom: spacing.md,
            },
          ]}
        />

        {/* Chips row skeleton */}
        <View style={[styles.chipsRow, { gap: spacing.sm, marginBottom: spacing.lg }]}>
          <Animated.View
            style={[
              styles.chipSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: opacityAnim,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.chipSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: opacityAnim,
                width: 70,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.chipSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: opacityAnim,
                width: 60,
              },
            ]}
          />
        </View>

        {/* Action buttons row skeleton */}
        <View style={[styles.buttonsRow, { gap: spacing.md, marginBottom: spacing.xl }]}>
          <Animated.View
            style={[
              styles.buttonSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                opacity: opacityAnim,
                flex: 1,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.buttonSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                opacity: opacityAnim,
                flex: 1,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.buttonSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                opacity: opacityAnim,
                flex: 1,
              },
            ]}
          />
        </View>

        {/* About box skeleton */}
        <Animated.View
          style={[
            styles.boxSkeleton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.lg,
              opacity: opacityAnim,
              marginBottom: spacing.lg,
            },
          ]}
        />

        {/* Reviews box skeleton */}
        <Animated.View
          style={[
            styles.reviewCardSkeleton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.lg,
              opacity: opacityAnim,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  coverSkeleton: {
    width: '100%',
    height: 240,
  },
  contentPadding: {
    flex: 1,
  },
  titleSkeleton: {
    width: '70%',
    height: 26,
  },
  ratingRowSkeleton: {
    width: '40%',
    height: 16,
  },
  chipsRow: {
    flexDirection: 'row',
  },
  chipSkeleton: {
    width: 80,
    height: 28,
  },
  buttonsRow: {
    flexDirection: 'row',
  },
  buttonSkeleton: {
    height: 48,
  },
  boxSkeleton: {
    width: '100%',
    height: 100,
  },
  reviewCardSkeleton: {
    width: '100%',
    height: 120,
  },
});
