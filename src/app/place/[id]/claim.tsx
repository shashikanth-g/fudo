import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ClaimPlaceScreen } from '@/features/claims/components/claim-place-screen';

export default function ClaimPlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ClaimPlaceScreen placeId={id} />;
}
