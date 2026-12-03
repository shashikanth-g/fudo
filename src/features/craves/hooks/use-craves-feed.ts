import { useMemo } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getCravesFeed } from '../api';
import { CravesFeedItem, CravesFeedScope } from '../types';

export const CRAVES_FEED_PAGE_SIZE = 10;

export interface UseCravesFeedCoords {
  latitude: number;
  longitude: number;
}

export function useCravesFeed(
  scope: CravesFeedScope,
  coords?: UseCravesFeedCoords | null,
  asOf?: string
) {
  const { user } = useSession();
  const userId = user?.id ?? 'anon';

  const roundedLat =
    coords?.latitude != null ? Math.round(coords.latitude * 100) / 100 : null;
  const roundedLng =
    coords?.longitude != null ? Math.round(coords.longitude * 100) / 100 : null;

  const queryKey = [
    'cravesFeed',
    userId,
    scope,
    roundedLat,
    roundedLng,
    asOf ?? null,
  ] as const;

  const query = useInfiniteQuery<CravesFeedItem[], Error>({
    queryKey,
    queryFn: ({ pageParam }) =>
      getCravesFeed({
        scope,
        lat: coords?.latitude ?? null,
        lng: coords?.longitude ?? null,
        pageOffset: pageParam as number,
        asOf: asOf ?? null,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage || lastPage.length < CRAVES_FEED_PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * CRAVES_FEED_PAGE_SIZE;
    },
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // Deduplicate items by post_id across page boundaries
  const pages = query.data?.pages;
  const items = useMemo(() => {
    if (!pages) return [];
    const seen = new Set<string>();
    const deduplicated: CravesFeedItem[] = [];
    for (const page of pages) {
      for (const item of page) {
        if (!seen.has(item.post_id)) {
          seen.add(item.post_id);
          deduplicated.push(item);
        }
      }
    }
    return deduplicated;
  }, [pages]);

  return {
    ...query,
    items,
  };
}

