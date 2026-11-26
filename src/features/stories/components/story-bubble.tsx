import { Avatar } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export interface StoryBubbleProps {
  isMe?: boolean;
  hasActiveStory?: boolean;
  hasUnseen?: boolean;
  storyCount?: number;
  avatarUrl?: string | null;
  displayName?: string | null;
  onPressStory?: () => void;
  onPressAdd?: () => void;
}

export const StoryBubble = memo(
  function StoryBubble({
    isMe = false,
    hasActiveStory = false,
    hasUnseen = false,
    storyCount = 0,
    avatarUrl,
    displayName,
    onPressStory,
    onPressAdd,
  }: StoryBubbleProps) {
    const { colors, typography, spacing, radius } = useTheme();

    const handlePressMain = useCallback(() => {
      if (isMe) {
        if ((hasActiveStory || storyCount > 0) && onPressStory) {
          onPressStory();
        } else if (onPressAdd) {
          onPressAdd();
        }
      } else if (onPressStory) {
        onPressStory();
      }
    }, [isMe, hasActiveStory, storyCount, onPressStory, onPressAdd]);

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
      if (hasActiveStory || storyCount > 0) {
        const count = storyCount > 0 ? storyCount : 1;
        const countText = count === 1 ? '1 story' : `${count} stories`;
        accessibilityLabel = `${strings.stories.bar.yourStory}, ${countText}, add`;
      } else {
        accessibilityLabel = strings.stories.bar.yourStoryAddA11y;
      }
    } else {
      const name = displayName || 'User';
      accessibilityLabel = hasUnseen
        ? strings.stories.bar.userStoryNewA11y.replace('{name}', name)
        : strings.stories.bar.userStoryViewedA11y.replace('{name}', name);
    }

    const showRing = isMe ? (hasActiveStory || storyCount > 0) : true;
    const ringColor = isMe
      ? colors.primary
      : (hasUnseen ? colors.storyRingUnseen : colors.storyRingSeen);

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
  }, (prevProps, nextProps) => {
    return (
      prevProps.isMe === nextProps.isMe &&
      prevProps.hasActiveStory === nextProps.hasActiveStory &&
      prevProps.hasUnseen === nextProps.hasUnseen &&
      prevProps.storyCount === nextProps.storyCount &&
      prevProps.avatarUrl === nextProps.avatarUrl &&
      prevProps.displayName === nextProps.displayName &&
      prevProps.onPressStory === nextProps.onPressStory &&
      prevProps.onPressAdd === nextProps.onPressAdd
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
