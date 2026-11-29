import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ManagePlaceScreen, ManagePlaceTab } from '@/features/owner';

const VALID_TABS: readonly ManagePlaceTab[] = ['details', 'hours', 'dishes', 'reviews', 'insights'];

export default function OwnerManageRoute() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();

  const initialTab: ManagePlaceTab = VALID_TABS.includes(tab as ManagePlaceTab)
    ? (tab as ManagePlaceTab)
    : 'details';

  return (
    <ManagePlaceScreen
      placeId={id}
      initialTab={initialTab}
    />
  );
}
