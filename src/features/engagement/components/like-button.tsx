import React, { memo, useCallback, useRef } from 'react';
import {
  Animated,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { formatCount } from '../utils';

export interface LikeButtonProps {
  postId: string;
  liked: boolean;
  likeCount: number;
  onPress: () => void;
  layout?: 'vertical' | 'horizontal';
  size?: number;
  iconColor?: string;
  textColor?: string;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const LikeButton = memo(function LikeButton({
  liked,
  likeCount,
  onPress,
  layout = 'vertical',
  size = 24,
  iconColor,
  textColor,
  backgroundColor,
  style,
}: LikeButtonProps) {
  const { colors, radius, typography } = useTheme();
  const bounceAnim = useRef(new Animated.Value(1)).current;

  const handlePress = useCallback(() => {
    Animated.sequence([
      Animated.timing(bounceAnim, {
        toValue: 1.25,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(bounceAnim, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    onPress();
  }, [bounceAnim, onPress]);

  const activeColor = colors.like;
  const defaultIconColor = iconColor ?? (layout === 'vertical' ? colors.mediaText : colors.text);
  const defaultTextColor = textColor ?? (layout === 'vertical' ? colors.mediaText : colors.textMuted);
  const formattedCount = formatCount(likeCount);

  const accessibilityLabel = `${strings.engagement.like}, ${likeCount} ${strings.engagement.likesCount.replace('{count}', '')}, ${
    liked ? strings.engagement.liked : strings.engagement.notLiked
  }`;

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
        <Animated.View style={{ transform: [{ scale: bounceAnim }] }}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={size}
            color={liked ? activeColor : defaultIconColor}
          />
        </Animated.View>
      </View>

      <Text
        style={[
          styles.countText,
          {
            color: liked ? activeColor : defaultTextColor,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.xs,
          },
          layout === 'horizontal' && { marginLeft: 6 },
        ]}
      >
        {formattedCount}
      </Text>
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

