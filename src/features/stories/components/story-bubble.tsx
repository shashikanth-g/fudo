import React, { memo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface StoryBubbleProps {
  isMe?: boolean;
  hasActiveStory?: boolean;
  hasUnseen?: boolean;
  avatarUrl?: string | null;
  displayName?: string | null;
  onPressStory?: () => void;
  onPressAdd?: () => void;
}

export const StoryBubble = memo(function StoryBubble({
  isMe = false,
  hasActiveStory = false,
  hasUnseen = false,
  avatarUrl,
  displayName,
  onPressStory,
  onPressAdd,
}: StoryBubbleProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const handlePressMain = useCallback(() => {
    if (isMe) {
      if (hasActiveStory && onPressStory) {
        onPressStory();
      } else if (onPressAdd) {
        onPressAdd();
      }
    } else if (onPressStory) {
      onPressStory();
    }
  }, [isMe, hasActiveStory, onPressStory, onPressAdd]);

  const handlePressPlus = useCallback(
    (e: { stopPropagation?: () => void }) => {
      e?.stopPropagation?.();
      if (onPressAdd) {
        onPressAdd();
      }
    },
    [onPressAdd]
  );

  // Determine accessibility label
  let accessibilityLabel = '';
  if (isMe) {
    accessibilityLabel = hasActiveStory
      ? strings.stories.bar.yourStoryViewA11y
      : strings.stories.bar.yourStoryAddA11y;
  } else {
    const name = displayName || 'User';
    accessibilityLabel = hasUnseen
      ? strings.stories.bar.userStoryNewA11y.replace('{name}', name)
      : strings.stories.bar.userStoryViewedA11y.replace('{name}', name);
  }

  const showRing = !isMe ? true : hasActiveStory;
  const ringColor = hasUnseen ? colors.storyRingUnseen : colors.storyRingSeen;

  return (
    <View style={[styles.container, { marginHorizontal: spacing.xs + 2 }]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handlePressMain}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={styles.avatarWrapper}
      >
        <View
          style={[
            styles.ringContainer,
            {
              borderColor: showRing ? ringColor : 'transparent',
              borderRadius: radius.full,
              padding: 2,
            },
          ]}
        >
          <Avatar
            url={avatarUrl}
            name={displayName || (isMe ? strings.stories.bar.yourStory : 'User')}
            size={56}
          />
        </View>

        {isMe && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handlePressPlus}
            accessibilityRole="button"
            accessibilityLabel={strings.stories.bar.yourStoryAddA11y}
            style={[
              styles.plusBadge,
              {
                backgroundColor: colors.primary,
                borderColor: colors.surface,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="add" size={14} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      <Text
        numberOfLines={1}
        style={[
          styles.nameLabel,
          {
            color: colors.text,
            fontFamily: hasUnseen && !isMe
              ? typography.fontFamily.semiBold
              : typography.fontFamily.regular,
            fontSize: typography.sizes.xs,
            marginTop: spacing.xs,
          },
        ]}
      >
        {isMe ? strings.stories.bar.yourStory : displayName || ''}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: 68,
  },
  avatarWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringContainer: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 22,
    height: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameLabel: {
    textAlign: 'center',
    width: 68,
  },
});
