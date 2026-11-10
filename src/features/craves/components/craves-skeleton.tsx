import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

interface CravesSkeletonProps {
  height?: number;
}

export function CravesSkeleton({ height }: CravesSkeletonProps) {
  const { colors, radius, spacing } = useTheme();
  const [opacityAnim] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.4,
          duration: 750,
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
        styles.container,
        {
          backgroundColor: colors.surfaceSubtle,
          height: height ?? '100%',
        },
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading craves feed"
    >
      {/* Right action bar placeholder */}
      <View style={[styles.actionBar, { right: spacing.md, bottom: spacing.xl + 40 }]}>
        {[1, 2, 3, 4, 5].map(i => (
          <Animated.View
            key={i}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                opacity: opacityAnim,
                marginBottom: spacing.sm,
              },
            ]}
          />
        ))}
      </View>

      {/* Bottom overlay placeholder */}
      <View style={[styles.bottomOverlay, { padding: spacing.md }]}>
        {/* Author row */}
        <View style={styles.authorRow}>
          <Animated.View
            style={[
              styles.avatar,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                opacity: opacityAnim,
              },
            ]}
          />
          <View style={[styles.authorText, { marginLeft: spacing.sm }]}>
            <Animated.View
              style={[
                styles.nameBar,
                {
                  backgroundColor: colors.surface,
                  borderRadius: radius.sm,
                  opacity: opacityAnim,
                },
              ]}
            />
            <Animated.View
              style={[
                styles.handleBar,
                {
                  backgroundColor: colors.surface,
                  borderRadius: radius.sm,
                  opacity: opacityAnim,
                  marginTop: 4,
                },
              ]}
            />
          </View>
        </View>

        {/* Place bar */}
        <Animated.View
          style={[
            styles.placeBar,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginTop: spacing.md,
            },
          ]}
        />

        {/* Chips row */}
        <View style={[styles.chipsRow, { marginTop: spacing.sm }]}>
          <Animated.View
            style={[
              styles.chip,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                opacity: opacityAnim,
                width: 90,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.chip,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                opacity: opacityAnim,
                width: 60,
                marginLeft: spacing.xs,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.chip,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                opacity: opacityAnim,
                width: 70,
                marginLeft: spacing.xs,
              },
            ]}
          />
        </View>

        {/* Caption bar */}
        <Animated.View
          style={[
            styles.captionBar,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginTop: spacing.sm,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.captionBarShort,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.sm,
              opacity: opacityAnim,
              marginTop: 4,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  actionBar: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 2,
  },
  actionButton: {
    width: 44,
    height: 44,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 64,
    zIndex: 2,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
  },
  authorText: {
    flex: 1,
  },
  nameBar: {
    width: 120,
    height: 14,
  },
  handleBar: {
    width: 80,
    height: 12,
  },
  placeBar: {
    width: 180,
    height: 18,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chip: {
    height: 24,
  },
  captionBar: {
    width: '90%',
    height: 14,
  },
  captionBarShort: {
    width: '60%',
    height: 14,
  },
});

