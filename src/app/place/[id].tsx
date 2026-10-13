import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PlaceProfileScreen } from '@/features/places';

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <PlaceProfileScreen id={id ?? ''} />;
}
