import { useCallback, useEffect } from 'react';
import { Alert, AppState, AppStateStatus } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { getMyRestriction } from '../api';
import { GetMyRestrictionResult } from '../types';
import { addRestrictionListener } from '../utils/error-mapper';
import { formatRestrictionDate } from '../utils/format-date';

export function useMyRestriction() {
  const { user } = useSession();
  const userId = user?.id;
  const queryClient = useQueryClient();

  const query = useQuery<GetMyRestrictionResult | null>({
    queryKey: ['moderation', 'restriction', userId],
    queryFn: () => getMyRestriction(),
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });

  // Refetch on app resume
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && userId) {
        query.refetch();
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      sub.remove();
    };
  }, [userId, query]);

  // Refetch whenever an API call reports a suspension/ban error
  useEffect(() => {
    const unsubscribe = addRestrictionListener(() => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: ['moderation', 'restriction', userId] });
      }
    });
    return unsubscribe;
  }, [userId, queryClient]);

  const restriction = query.data ?? null;
  const isRestricted = Boolean(restriction);

  const bannerText = restriction
    ? restriction.kind === 'suspension' && restriction.ends_at
      ? strings.moderation.restriction.bannerSuspended.replace(
          '{date}',
          formatRestrictionDate(restriction.ends_at)
        )
      : strings.moderation.restriction.bannerBanned
    : '';

  const blockedMessage = restriction
    ? restriction.kind === 'suspension'
      ? strings.moderation.restriction.blockedSuspended
      : strings.moderation.restriction.blockedBanned
    : '';

  const checkRestrictedAction = useCallback((): boolean => {
    if (!isRestricted) return false;

    Alert.alert(
      strings.common?.error ?? 'Account Notice',
      blockedMessage,
      [{ text: strings.common?.ok ?? 'OK' }]
    );
    return true;
  }, [isRestricted, blockedMessage]);

  return {
    ...query,
    restriction,
    isRestricted,
    bannerText,
    blockedMessage,
    checkRestrictedAction,
  };
}
