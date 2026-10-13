import { useMemo } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { DietType, PlaceType, PriceTier } from '@/types/database';
import { searchPlaces } from '../api';
import { PlaceItem } from '../types';

export interface CoordinatesInput {
  latitude?: number;
  longitude?: number;
  lat?: number;
  lng?: number;
}

export interface UseNearbyPlacesOptions {
  q?: string | null;
  types?: PlaceType[] | null;
  tiers?: PriceTier[] | null;
  diets?: DietType[] | null;
  minRating?: number;
  openNow?: boolean;
}

const PAGE_SIZE = 20;

export function useNearbyPlaces(
  center: CoordinatesInput,
  radiusM: number,
  options?: UseNearbyPlacesOptions
) {
  const lat = center.latitude ?? center.lat ?? 0;
  const lng = center.longitude ?? center.lng ?? 0;

  const latRounded = Number(lat.toFixed(3));
  const lngRounded = Number(lng.toFixed(3));

  const q = options?.q?.trim() || null;
  const types = options?.types && options.types.length > 0 ? [...options.types].sort() : null;
  const tiers = options?.tiers && options.tiers.length > 0 ? [...options.tiers].sort() : null;
  const diets = options?.diets && options.diets.length > 0 ? [...options.diets].sort() : null;
  const minRating = options?.minRating ?? 0;
  const openNow = options?.openNow ?? false;

  const query = useInfiniteQuery({
    queryKey: [
      'nearbyPlaces',
      latRounded,
      lngRounded,
      radiusM,
      q,
      types,
      tiers,
      diets,
      minRating,
      openNow,
    ],
    queryFn: ({ pageParam = 0 }) =>
      searchPlaces({
        q,
        lat,
        lng,
        radiusM,
        types,
        tiers,
        diets,
        minRating,
        openNow,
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
    placeholderData: keepPreviousData,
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
