import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { useUserLocation } from '@/features/map/hooks';
import { listMyFavourites } from '../api';
import { FavouriteListType, GetMyFavouritesResult } from '../types';

const PAGE_SIZE = 20;

export function useMyFavourites(listType: FavouriteListType) {
  const { user } = useSession();
  const userId = user?.id;

  const userLocation = useUserLocation();
  const lat =
    userLocation.status === 'granted' ? userLocation.coords?.lat ?? null : null;
  const lng =
    userLocation.status === 'granted' ? userLocation.coords?.lng ?? null : null;

  const query = useInfiniteQuery<GetMyFavouritesResult[]>({
    queryKey: ['myFavourites', userId, listType, lat, lng],
    queryFn: ({ pageParam = 0 }) =>
      listMyFavourites({
        listType,
        lat,
        lng,
        pageOffset: pageParam as number,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
  });

  const favourites = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: GetMyFavouritesResult[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    favourites,
  };
}
