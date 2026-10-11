import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function ReelsPlaceholder() {
  const { reels } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={reels.title}
      description={reels.description}
      iconName="play-circle-outline"
      badgeText={reels.label}
    />
  );
}
