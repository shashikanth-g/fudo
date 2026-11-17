import React, { memo, useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  View,
} from 'react-native';

export interface StoryProgressBarProps {
  totalCount: number;
  currentIndex: number;
  durationMs: number;
  isPaused: boolean;
  onComplete: () => void;
}

export const StoryProgressBar = memo(function StoryProgressBar({
  totalCount,
  currentIndex,
  durationMs,
  isPaused,
  onComplete,
}: StoryProgressBarProps) {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pausedProgressRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const duration = Math.max(1000, durationMs);

  useEffect(() => {
    // Reset progress when index changes
    progressAnim.setValue(0);
    pausedProgressRef.current = 0;
  }, [currentIndex, progressAnim]);

  useEffect(() => {
    if (totalCount <= 0 || currentIndex >= totalCount) return;

    if (isPaused) {
      // Pause: stop animation and capture current progress
      progressAnim.stopAnimation(value => {
        pausedProgressRef.current = value;
      });
      return;
    }

    // Calculate remaining duration based on paused progress
    const startProgress = pausedProgressRef.current;
    const remainingTime = Math.max(100, Math.round(duration * (1 - startProgress)));

    const animation = Animated.timing(progressAnim, {
      toValue: 1,
      duration: remainingTime,
      useNativeDriver: false,
    });

    animation.start(({ finished }) => {
      if (finished) {
        pausedProgressRef.current = 0;
        onCompleteRef.current();
      }
    });

    return () => {
      animation.stop();
    };
  }, [currentIndex, duration, isPaused, totalCount, progressAnim]);

  if (totalCount <= 1) return null;

  return (
    <View style={styles.container}>
      {Array.from({ length: totalCount }).map((_, index) => {
        let fillWidth: Animated.AnimatedInterpolation<string | number> | string = '0%';

        if (index < currentIndex) {
          fillWidth = '100%';
        } else if (index === currentIndex) {
          fillWidth = progressAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
          });
        }

        return (
          <View key={`prog-seg-${index}`} style={styles.track}>
            <Animated.View
              style={[
                styles.fill,
                {
                  width: fillWidth,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 4,
    height: 4,
    width: '100%',
  },
  track: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
});
