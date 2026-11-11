import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export function NotificationSkeleton() {
  const { colors, radius, spacing } = useTheme();
  const [pulseAnim] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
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
  }, [pulseAnim]);

  return (
    <View style={styles.container}>
      {[1, 2, 3, 4, 5, 6, 7].map((key) => (
        <View
          key={key}
          style={[
            styles.row,
            {
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderBottomColor: colors.border,
            },
          ]}
        >
          {/* Avatar Skeleton */}
          <Animated.View
            style={[
              styles.avatarSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: pulseAnim,
              },
            ]}
          />

          {/* Text lines */}
          <View style={[styles.textWrapper, { marginLeft: spacing.md }]}>
            <Animated.View
              style={[
                styles.lineOne,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  opacity: pulseAnim,
                },
              ]}
            />
            <Animated.View
              style={[
                styles.lineTwo,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  opacity: pulseAnim,
                  marginTop: spacing.xs,
                },
              ]}
            />
          </View>

          {/* Right thumbnail skeleton */}
          <Animated.View
            style={[
              styles.thumbSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                opacity: pulseAnim,
                marginLeft: spacing.md,
              },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarSkeleton: {
    width: 44,
    height: 44,
  },
  textWrapper: {
    flex: 1,
  },
  lineOne: {
    width: '75%',
    height: 14,
  },
  lineTwo: {
    width: '40%',
    height: 10,
  },
  thumbSkeleton: {
    width: 44,
    height: 44,
  },
});

