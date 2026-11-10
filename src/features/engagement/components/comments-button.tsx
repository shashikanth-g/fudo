import React, { memo } from 'react';
import {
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

export interface CommentsButtonProps {
  commentCount: number;
  onPress: () => void;
  layout?: 'vertical' | 'horizontal';
  size?: number;
  iconColor?: string;
  textColor?: string;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const CommentsButton = memo(function CommentsButton({
  commentCount,
  onPress,
  layout = 'vertical',
  size = 24,
  iconColor,
  textColor,
  backgroundColor,
  style,
}: CommentsButtonProps) {
  const { colors, radius, typography } = useTheme();

  const defaultIconColor = iconColor ?? (layout === 'vertical' ? colors.mediaText : colors.text);
  const defaultTextColor = textColor ?? (layout === 'vertical' ? colors.mediaText : colors.textMuted);
  const formattedCount = formatCount(commentCount);

  const accessibilityLabel = `${strings.engagement.commentsTitle}, ${commentCount} ${strings.engagement.commentsCount.replace('{count}', '')}`;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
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
        <Ionicons
          name="chatbubble-outline"
          size={size}
          color={defaultIconColor}
        />
      </View>

      <Text
        style={[
          styles.countText,
          {
            color: defaultTextColor,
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

