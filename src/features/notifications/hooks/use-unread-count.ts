import { useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getUnreadCount } from '../api';

export function useUnreadCount() {
  const { user } = useSession();
  const currentUserId = user?.id;

  const query = useQuery<number, Error>({
    queryKey: ['unreadNotificationCount', currentUserId],
    queryFn: async () => {
      return await getUnreadCount();
    },
    enabled: Boolean(currentUserId),
    refetchInterval: 60_000, // 60 seconds while in foreground
    refetchIntervalInBackground: false,
    placeholderData: (previousData) => previousData, // keep last known value while loading
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5, // in-memory only (never persisted)
    retry: 1,
  });

  // Refetch when app returns to foreground
  useEffect(() => {
    if (!currentUserId) return;

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          void query.refetch();
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, [currentUserId, query]);

  return query;
}

