import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { checkIsAdmin } from '../api';

/**
 * Hook to verify if the currently logged-in user is an administrator.
 * Uses query key ['isAdmin', userId].
 * Refetches when app returns to foreground and on mount.
 * Retries on failure instead of caching an error as non-admin false.
 */
export function useIsAdmin() {
  const { user } = useSession();
  const userId = user?.id;

  const query = useQuery<boolean, Error>({
    queryKey: ['isAdmin', userId],
    queryFn: () => {
      if (!userId) {
        return Promise.resolve(false);
      }
      return checkIsAdmin();
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 30, // 30 seconds
    refetchOnMount: 'always',
    retry: 3,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  const { refetch } = query;

  // Refetch when the app returns to the foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && userId) {
        refetch();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [userId, refetch]);

  const isAdmin = query.isSuccess ? Boolean(query.data) : false;

  return {
    isAdmin,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
