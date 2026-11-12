import { useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getRequestCount } from '../api';

export function useRequestCount() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useQuery<number, Error>({
    queryKey: ['chat', 'request-count', userId],
    queryFn: async () => {
      return getRequestCount();
    },
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    placeholderData: previousData => previousData,
    staleTime: 1000 * 15,
    gcTime: 1000 * 60 * 5,
    retry: 1,
  });

  useEffect(() => {
    if (!userId) return;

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
  }, [userId, query]);

  return query;
}

