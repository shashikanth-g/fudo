import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { searchPlaces } from '../api';
import { PlaceItem } from '../types';

export interface CoordinatesInput {
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
}

const PAGE_SIZE = 20;

export function useNearbyPlaces(center: CoordinatesInput, radiusM: number) {
  const lat = center.latitude ?? center.lat ?? 0;
  const lng = center.longitude ?? center.lng ?? 0;

  const latRounded = Number(lat.toFixed(3));
  const lngRounded = Number(lng.toFixed(3));

  const query = useInfiniteQuery({
    queryKey: ['nearbyPlaces', latRounded, lngRounded, radiusM],
    queryFn: ({ pageParam = 0 }) =>
      searchPlaces({
        lat,
        lng,
        radiusM,
        pageSize: PAGE_SIZE,
        pageOffset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      // Stop when a page returns fewer than 20
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      // Next page offset = pages loaded * 20
      return allPages.length * PAGE_SIZE;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // De-duplicate places by id across all loaded pages
  const places = useMemo(() => {
    if (!query.data?.pages) return [];

    const seen = new Set<string>();
    const deduplicated: PlaceItem[] = [];

    for (const page of query.data.pages) {
      for (const place of page) {
        if (!seen.has(place.id)) {
          seen.add(place.id);
          deduplicated.push(place);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    places,
  };
}
