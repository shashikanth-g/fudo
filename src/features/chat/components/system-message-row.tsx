import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ChatMessageItem } from '../types';

interface SystemMessageRowProps {
  message: ChatMessageItem;
  currentUserId?: string | null;
}

export function formatSystemMessageText(
  message: ChatMessageItem,
  currentUserId?: string | null
): string {
  const { systemEvents } = strings.chat;
  const isActorMe = Boolean(
    (currentUserId && message.sender_id === currentUserId) || message.is_mine
  );
  const isTargetMe = Boolean(
    currentUserId && message.target_user_id === currentUserId
  );

  const actorName = isActorMe
    ? systemEvents.you
    : message.sender_display_name ||
      (message.sender_username ? `@${message.sender_username}` : systemEvents.someone);

  const targetName = isTargetMe
    ? 'you'
    : message.target_display_name ||
      (message.target_username ? `@${message.target_username}` : systemEvents.someone);

  switch (message.system_event) {
    case 'created':
      return isActorMe
        ? systemEvents.createdYou
        : systemEvents.created.replace('{actor}', actorName);

    case 'joined':
      if (isActorMe) {
        return systemEvents.joinedYouActor.replace('{target}', targetName);
      }
      if (isTargetMe) {
        return systemEvents.joinedYouTarget.replace('{actor}', actorName);
      }
      return systemEvents.joined
        .replace('{actor}', actorName)
        .replace('{target}', targetName);

    case 'left':
      return isActorMe
        ? systemEvents.leftYou
        : systemEvents.left.replace('{actor}', actorName);

    case 'removed':
      if (isActorMe) {
        return systemEvents.removedYouActor.replace('{target}', targetName);
      }
      if (isTargetMe) {
        return systemEvents.removedYouTarget.replace('{actor}', actorName);
      }
      return systemEvents.removed
        .replace('{actor}', actorName)
        .replace('{target}', targetName);

    case 'renamed':
      return isActorMe
        ? systemEvents.renamedYou.replace('{body}', message.body || '')
        : systemEvents.renamed
            .replace('{actor}', actorName)
            .replace('{body}', message.body || '');

    case 'admin_added':
      if (isActorMe) {
        return systemEvents.adminAddedYouActor.replace('{target}', targetName);
      }
      if (isTargetMe) {
        return systemEvents.adminAddedYouTarget.replace('{actor}', actorName);
      }
      return systemEvents.adminAdded
        .replace('{actor}', actorName)
        .replace('{target}', targetName);

    case 'photo_changed':
      return isActorMe
        ? systemEvents.photoChangedYou
        : systemEvents.photoChanged.replace('{actor}', actorName);

    default:
      return message.body || '';
  }
}

export const SystemMessageRow = memo(function SystemMessageRow({
  message,
  currentUserId,
}: SystemMessageRowProps) {
  const { colors, typography, spacing } = useTheme();
  const text = formatSystemMessageText(message, currentUserId);

  if (!text) return null;

  return (
    <View
      style={[
        styles.container,
        {
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.xs,
          marginVertical: 4,
        },
      ]}
      accessibilityRole="text"
      accessibilityLabel={text}
    >
      <Text
        style={[
          styles.text,
          {
            color: colors.textMuted,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.xs,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  text: {
    textAlign: 'center',
  },
});
