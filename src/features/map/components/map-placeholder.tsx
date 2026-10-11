import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function MapPlaceholder() {
  const { map } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={map.title}
      description={map.description}
      iconName="map-outline"
      badgeText={appConfig.appName}
      subtitle={appConfig.tagline}
    />
  );
}
