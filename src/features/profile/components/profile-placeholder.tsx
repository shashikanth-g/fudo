import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function ProfilePlaceholder() {
  const { profile } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={profile.title}
      description={profile.description}
      iconName="person-outline"
      badgeText={profile.label}
    />
  );
}
