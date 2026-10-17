import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ManagePlaceScreen } from '@/features/owner';

export default function OwnerManageRoute() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();

  return (
    <ManagePlaceScreen
      placeId={id}
      initialTab={tab === 'hours' ? 'hours' : 'details'}
    />
  );
}
