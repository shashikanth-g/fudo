import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export function CommentsSkeleton() {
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
    <View style={[styles.container, { padding: spacing.md }]}>
      {[1, 2, 3, 4].map(i => (
        <View key={i} style={[styles.row, { marginBottom: spacing.md }]}>
          <Animated.View
            style={[
              styles.avatar,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                opacity: opacityAnim,
              },
            ]}
          />
          <View style={[styles.content, { marginLeft: spacing.sm }]}>
            <Animated.View
              style={[
                styles.authorBar,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  opacity: opacityAnim,
                },
              ]}
            />
            <Animated.View
              style={[
                styles.bodyBar,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  opacity: opacityAnim,
                  marginTop: 6,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
  },
  avatar: {
    width: 32,
    height: 32,
  },
  content: {
    flex: 1,
  },
  authorBar: {
    width: 120,
    height: 12,
  },
  bodyBar: {
    width: '85%',
    height: 14,
  },
});

