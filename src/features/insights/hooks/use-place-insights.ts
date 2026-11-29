import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import {
  getPlaceInsightsDaily,
  getPlaceInsightsSummary,
  getPlaceTopPosts,
  getPlaceViewHours,
} from '../api';
import { InsightsPeriod, PlaceInsightsData } from '../types';

export function usePlaceInsights(placeId: string, days: InsightsPeriod = 7) {
  const { user } = useSession();
  const userId = user?.id;

  const queryKey = ['insights', 'place', userId, placeId, days] as const;

  const query = useQuery<PlaceInsightsData>({
    queryKey,
    queryFn: async () => {
      // Load all four place functions in parallel
      const [summary, daily, hours, topPosts] = await Promise.all([
        getPlaceInsightsSummary(placeId, days),
        getPlaceInsightsDaily(placeId, days),
        getPlaceViewHours(placeId, days),
        getPlaceTopPosts(placeId, days),
      ]);

      return {
        summary,
        daily,
        hours,
        topPosts,
      };
    },
    enabled: Boolean(userId && placeId),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60, // 1 minute
  });

  const { refetch, ...rest } = query;

  // Refetch when screen gains focus
  useFocusEffect(
    useCallback(() => {
      if (userId && placeId) {
        void refetch();
      }
    }, [userId, placeId, refetch])
  );

  return {
    ...rest,
    refetch,
    insights: query.data,
  };
}
