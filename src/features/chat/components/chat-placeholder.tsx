import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function ChatPlaceholder() {
  const { chat } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={chat.title}
      description={chat.description}
      iconName="chatbubble-outline"
      badgeText={chat.label}
    />
  );
}
