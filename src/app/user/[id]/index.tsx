import React, { useEffect } from 'react';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useSession } from '@/features/auth';
import { PublicProfileScreen } from '@/features/social';

export default function UserProfileRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();

  useEffect(() => {
    if (id && user?.id && id === user.id) {
      router.replace('/(tabs)/profile' as Href);
    }
  }, [id, user?.id, router]);

  if (!id || (user?.id && id === user.id)) {
    return null;
  }

  return <PublicProfileScreen userId={id} />;
}

