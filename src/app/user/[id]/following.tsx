import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { FollowListScreen } from '@/features/social';

export default function UserFollowingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!id) {
    return null;
  }

  return <FollowListScreen userId={id} kind="following" />;
}

