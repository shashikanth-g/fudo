import React, { memo, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PizzaIcon } from '@/components/pizza-icon';
import { REACTION_CONFIG } from '@/config';
import { useTheme } from '@/theme';

export interface YumBurstProps {
  visible: boolean;
  onAnimationEnd?: () => void;
}

interface MiniSliceConfig {
  angle: number;
  radius: number;
  rot: number;
  delay: number;
  dx: number;
  dy: number;
}

const MINI_SLICES: MiniSliceConfig[] = [
  { angle: -90, radius: 120, rot: -160, delay: 0 },
  { angle: -30, radius: 150, rot: 160, delay: 40 },
  { angle: 30, radius: 120, rot: -160, delay: 80 },
  { angle: 90, radius: 150, rot: 160, delay: 120 },
  { angle: 150, radius: 120, rot: -160, delay: 160 },
  { angle: 210, radius: 150, rot: 160, delay: 200 },
].map(s => {
  const rad = (s.angle * Math.PI) / 180;
  return {
    ...s,
    dx: Math.round(Math.cos(rad) * s.radius),
    dy: Math.round(Math.sin(rad) * s.radius),
  };
});

export const YumBurst = memo(function YumBurst({
  visible,
  onAnimationEnd,
}: YumBurstProps) {
  const { colors, radius, typography } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  const isPlayingRef = useRef(false);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  const masterAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const miniAnims = useRef(MINI_SLICES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      setReduceMotion(Boolean(enabled));
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

    if (isPlayingRef.current) {
      return;
    }
    isPlayingRef.current = true;

    masterAnim.setValue(0);
    fadeAnim.setValue(0);
    miniAnims.forEach(anim => anim.setValue(0));

    if (reduceMotion) {
      const anim = Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]);
      animRef.current = anim;
      anim.start(() => {
        isPlayingRef.current = false;
        onAnimationEnd?.();
      });
    } else {
      const anim = Animated.parallel([
        Animated.timing(masterAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        ...MINI_SLICES.map((slice, i) =>
          Animated.sequence([
            Animated.delay(slice.delay),
            Animated.timing(miniAnims[i], {
              toValue: 1,
              duration: 800,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ])
        ),
      ]);
      animRef.current = anim;
      anim.start(() => {
        isPlayingRef.current = false;
        onAnimationEnd?.();
      });
    }

    return () => {
      animRef.current?.stop();
      isPlayingRef.current = false;
    };
  }, [visible, reduceMotion, masterAnim, fadeAnim, miniAnims, onAnimationEnd]);

  if (!visible) return null;

  if (reduceMotion) {
    return (
      <View pointerEvents="none" style={styles.container}>
        <Animated.View style={{ opacity: fadeAnim }}>
          <PizzaIcon size={130} filled />
        </Animated.View>
      </View>
    );
  }

  const bigScale = masterAnim.interpolate({
    inputRange: [0, 0.22, 0.38, 0.78, 1.0],
    outputRange: [0, 1.15, 1.0, 1.0, 1.05],
  });

  const bigRotate = masterAnim.interpolate({
    inputRange: [0, 0.22, 0.38, 1.0],
    outputRange: ['-18deg', '4deg', '0deg', '0deg'],
  });

  const bigTranslateY = masterAnim.interpolate({
    inputRange: [0, 0.78, 1.0],
    outputRange: [0, 0, -20],
  });

  const bigOpacity = masterAnim.interpolate({
    inputRange: [0, 0.22, 0.78, 1.0],
    outputRange: [0, 1, 1, 0],
  });

  const labelScale = masterAnim.interpolate({
    inputRange: [0, 0.18, 0.34, 0.8, 1.0],
    outputRange: [0.6, 0.6, 1.1, 1.0, 0.9],
  });

  const labelTranslateY = masterAnim.interpolate({
    inputRange: [0, 0.18, 0.34, 0.8, 1.0],
    outputRange: [10, 10, 0, 0, -18],
  });

  const labelOpacity = masterAnim.interpolate({
    inputRange: [0, 0.18, 0.34, 0.8, 1.0],
    outputRange: [0, 0, 1, 1, 0],
  });

  return (
    <View pointerEvents="none" style={styles.container}>
      <View style={styles.centerAnchor}>
        {/* Bold curved "Yum!" pill above centre pizza */}
        <Animated.View
          style={[
            styles.labelPill,
            {
              backgroundColor: colors.yumCrust,
              borderRadius: radius.full,
              opacity: labelOpacity,
              transform: [{ translateY: labelTranslateY }, { scale: labelScale }],
            },
          ]}
        >
          <Text
            style={[
              styles.labelText,
              {
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {REACTION_CONFIG.burstLabel}
          </Text>
        </Animated.View>

        {/* Big Pizza (130px) */}
        <Animated.View
          style={[
            styles.bigPizza,
            {
              opacity: bigOpacity,
              transform: [{ translateY: bigTranslateY }, { scale: bigScale }, { rotate: bigRotate }],
            },
          ]}
        >
          <PizzaIcon size={130} filled />
        </Animated.View>

        {/* 6 Mini Pizzas (34px) shooting outward */}
        {MINI_SLICES.map((slice, i) => {
          const tx = miniAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0, slice.dx],
          });
          const ty = miniAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0, slice.dy],
          });
          const sc = miniAnims[i].interpolate({
            inputRange: [0, 0.15, 1],
            outputRange: [0, 1, 0.4],
          });
          const ro = miniAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: ['0deg', `${slice.rot}deg`],
          });
          const op = miniAnims[i].interpolate({
            inputRange: [0, 0.15, 0.75, 1],
            outputRange: [0, 1, 1, 0],
          });

          return (
            <Animated.View
              key={i}
              style={[
                styles.miniPizza,
                {
                  opacity: op,
                  transform: [{ translateX: tx }, { translateY: ty }, { scale: sc }, { rotate: ro }],
                },
              ]}
            >
              <PizzaIcon size={34} filled />
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  centerAnchor: {
    position: 'absolute',
    top: '46%',
    left: '50%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelPill: {
    position: 'absolute',
    bottom: 75,
    paddingHorizontal: 16,
    paddingVertical: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 10,
  },
  labelText: {
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  bigPizza: {
    width: 130,
    height: 130,
    marginLeft: -65,
    marginTop: -65,
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  miniPizza: {
    width: 34,
    height: 34,
    marginLeft: -17,
    marginTop: -17,
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
