import { useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getUnreadChatCount } from '../api';

export function useUnreadChatCount() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useQuery<number, Error>({
    queryKey: ['chat', 'unread-count', userId],
    queryFn: async () => {
      return getUnreadChatCount();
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

