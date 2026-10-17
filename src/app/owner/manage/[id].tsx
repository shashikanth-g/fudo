import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ManagePlaceScreen } from '@/features/owner';

export default function OwnerManageRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ManagePlaceScreen placeId={id} />;
}
