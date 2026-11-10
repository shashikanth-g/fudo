import { useTheme } from '@/theme';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

export function PublicProfileSkeleton() {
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
    <View style={[styles.container, { paddingHorizontal: spacing.lg, paddingTop: spacing.lg }]}>
      {/* Header Row */}
      <View style={styles.headerRow}>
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
        <View style={[styles.nameWrapper, { marginLeft: spacing.lg }]}>
          <Animated.View
            style={[
              styles.nameSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                opacity: pulseAnim,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.handleSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                marginTop: spacing.xs,
                opacity: pulseAnim,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.badgeSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginTop: spacing.xs,
                opacity: pulseAnim,
              },
            ]}
          />
        </View>
      </View>

      {/* Button Skeleton */}
      <Animated.View
        style={[
          styles.buttonSkeleton,
          {
            backgroundColor: colors.surfaceSubtle,
            borderRadius: radius.full,
            marginTop: spacing.md,
            opacity: pulseAnim,
          },
        ]}
      />

      {/* Stats Card Skeleton */}
      <Animated.View
        style={[
          styles.statsSkeleton,
          {
            backgroundColor: colors.surfaceSubtle,
            borderRadius: radius.md,
            marginTop: spacing.md,
            opacity: pulseAnim,
          },
        ]}
      />

      {/* Posts Grid Skeletons */}
      <View style={[styles.gridRow, { marginTop: spacing.xl }]}>
        {[1, 2, 3, 4, 5, 6].map(key => (
          <Animated.View
            key={key}
            style={[
              styles.postSkeleton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                opacity: pulseAnim,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export function FollowListSkeleton() {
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
      {[1, 2, 3, 4, 5, 6, 7].map(key => (
        <View
          key={key}
          style={[
            styles.listItem,
            {
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.listAvatar,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: pulseAnim,
              },
            ]}
          />
          <View style={[styles.listInfo, { marginLeft: spacing.md }]}>
            <Animated.View
              style={[
                styles.listName,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  opacity: pulseAnim,
                },
              ]}
            />
            <Animated.View
              style={[
                styles.listHandle,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  marginTop: spacing.xs,
                  opacity: pulseAnim,
                },
              ]}
            />
          </View>
          <Animated.View
            style={[
              styles.listButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: pulseAnim,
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
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarSkeleton: {
    width: 80,
    height: 80,
  },
  nameWrapper: {
    flex: 1,
  },
  nameSkeleton: {
    width: '60%',
    height: 20,
  },
  handleSkeleton: {
    width: '40%',
    height: 14,
  },
  badgeSkeleton: {
    width: 70,
    height: 18,
  },
  buttonSkeleton: {
    width: '100%',
    height: 40,
  },
  statsSkeleton: {
    width: '100%',
    height: 60,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  postSkeleton: {
    width: '32%',
    aspectRatio: 1,
    marginBottom: 8,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listAvatar: {
    width: 44,
    height: 44,
  },
  listInfo: {
    flex: 1,
  },
  listName: {
    width: '50%',
    height: 16,
  },
  listHandle: {
    width: '35%',
    height: 12,
  },
  listButton: {
    width: 80,
    height: 32,
  },
});
