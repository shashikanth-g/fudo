import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getOwnerInsightsOverview } from '../api';
import { InsightsPeriod, OwnerInsightsOverviewRow } from '../types';

export function useOwnerInsightsOverview(days: InsightsPeriod = 7) {
  const { user } = useSession();
  const userId = user?.id;

  const queryKey = ['insights', 'overview', userId, days] as const;

  const query = useQuery<OwnerInsightsOverviewRow[]>({
    queryKey,
    queryFn: () => getOwnerInsightsOverview(days),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60, // 1 minute
  });

  const { refetch, ...rest } = query;

  // Refetch when screen gains focus
  useFocusEffect(
    useCallback(() => {
      if (userId) {
        void refetch();
      }
    }, [userId, refetch])
  );

  return {
    ...rest,
    refetch,
    places: query.data ?? [],
  };
}
