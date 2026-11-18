import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getNearbyOwnerStories } from '../api';
import { NearbyOwnerStoryItem } from '../types';

export function round2(num: number): number {
  return Math.round(num * 100) / 100;
}

export const NEARBY_OWNER_STORIES_QUERY_KEY = (
  userId?: string,
  lat?: number,
  lng?: number
) => [
  'nearby-owner-stories',
  userId ?? 'anonymous',
  lat != null ? round2(lat) : 0,
  lng != null ? round2(lng) : 0,
];

/**
 * Fetches nearby approved places with active public owner stories.
 * Refetches every 60 seconds while the Map tab is focused and the app is active,
 * on tab focus and on app resume.
 */
export function useNearbyOwnerStories(
  coords: { lat: number; lng: number } | null,
  isFocused: boolean = true
) {
  const { user } = useSession();
  const userId = user?.id;

  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState ?? 'active') as AppStateStatus
  );
  const appActive = appState === 'active';

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      setAppState(nextState);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const shouldPoll = Boolean(userId) && Boolean(coords) && isFocused && appActive;

  const query = useQuery<NearbyOwnerStoryItem[], Error>({
    queryKey: NEARBY_OWNER_STORIES_QUERY_KEY(userId, coords?.lat, coords?.lng),
    queryFn: () => {
      if (!coords) return [];
      return getNearbyOwnerStories({ lat: coords.lat, lng: coords.lng, radiusM: 10000 });
    },
    enabled: Boolean(userId) && Boolean(coords),
    refetchInterval: shouldPoll ? 60000 : false,
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
    staleTime: 30000,
  });

  // Refetch when screen gains focus
  const prevFocusedRef = useRef(isFocused);
  useEffect(() => {
    if (!prevFocusedRef.current && isFocused && userId && coords) {
      void query.refetch();
    }
    prevFocusedRef.current = isFocused;
  }, [isFocused, userId, coords, query]);

  // Refetch when app returns to foreground
  const prevAppActiveRef = useRef(appActive);
  useEffect(() => {
    if (!prevAppActiveRef.current && appActive && isFocused && userId && coords) {
      void query.refetch();
    }
    prevAppActiveRef.current = appActive;
  }, [appActive, isFocused, userId, coords, query]);

  return query;
}
