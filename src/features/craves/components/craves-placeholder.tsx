import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function CravesPlaceholder() {
  const { craves } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={craves.title}
      description={craves.description}
      iconName="play-circle-outline"
      badgeText={craves.label}
    />
  );
}
