import React, { memo, useCallback, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { PizzaIcon } from '@/components/pizza-icon';
import { REACTION_CONFIG, strings } from '@/config';
import { useTheme } from '@/theme';
import { formatCompactCount } from '@/utils/format';

export interface YumButtonProps {
  postId?: string;
  liked: boolean;
  likeCount: number;
  onPress: () => void;
  layout?: 'vertical' | 'horizontal';
  size?: number;
  variant?: 'media' | 'light';
  textColor?: string;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const YumButton = memo(function YumButton({
  liked,
  likeCount,
  onPress,
  layout = 'vertical',
  size,
  variant,
  textColor,
  backgroundColor,
  style,
}: YumButtonProps) {
  const { colors, radius, typography } = useTheme();
  const popAnim = useRef(new Animated.Value(1)).current;

  const handlePress = useCallback(() => {
    popAnim.setValue(0);
    Animated.timing(popAnim, {
      toValue: 1,
      duration: 380,
      easing: Easing.bezier(0.2, 1.6, 0.4, 1),
      useNativeDriver: true,
    }).start();

    onPress();
  }, [onPress, popAnim]);

  const scale = popAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 1],
  });

  const rotate = popAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-14deg', '0deg'],
  });

  const iconSize = size ?? (layout === 'vertical' ? 34 : 24);
  const iconVariant = variant ?? (layout === 'horizontal' ? 'light' : 'media');
  const defaultTextColor =
    textColor ?? (layout === 'vertical' ? colors.mediaText : colors.textMuted);
  const formattedCount = formatCompactCount(likeCount);

  const countWord =
    likeCount === 1 ? REACTION_CONFIG.countWordSingular : REACTION_CONFIG.countWordPlural;
  const statusWord = liked ? strings.engagement.liked : strings.engagement.notLiked;
  const accessibilityLabel = `${REACTION_CONFIG.name}, ${likeCount} ${countWord}, ${statusWord}`;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: liked }}
      style={[
        layout === 'vertical' ? styles.verticalContainer : styles.horizontalContainer,
        style,
      ]}
    >
      <View
        style={[
          layout === 'vertical' && styles.iconCircle,
          layout === 'vertical' && {
            backgroundColor: backgroundColor ?? colors.mediaActionBg,
            borderRadius: radius.full,
          },
        ]}
      >
        <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
          <PizzaIcon size={iconSize} filled={liked} variant={iconVariant} />
        </Animated.View>
      </View>

      {Boolean(formattedCount) && (
        <Text
          style={[
            styles.countText,
            {
              color:
                layout === 'vertical'
                  ? colors.mediaText
                  : liked
                    ? colors.yumCrust
                    : defaultTextColor,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
            },
            layout === 'horizontal' && { marginLeft: 6 },
          ]}
        >
          {formattedCount}
        </Text>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  verticalContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizontalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  countText: {
    letterSpacing: 0.2,
  },
});

