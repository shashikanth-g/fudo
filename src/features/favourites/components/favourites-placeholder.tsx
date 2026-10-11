import React from 'react';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';

export function FavouritesPlaceholder() {
  const { favourites } = appConfig.tabs;
  return (
    <PlaceholderScreen
      title={favourites.title}
      description={favourites.description}
      iconName="heart-outline"
      badgeText={favourites.label}
    />
  );
}
