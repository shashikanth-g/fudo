import { useQuery } from '@tanstack/react-query';
import { getMyFavouriteMap } from '../api';
import { FavouriteMap } from '../types';

export const FAVOURITE_MAP_QUERY_KEY = ['favouriteMap'] as const;

export function useFavouriteMap() {
  return useQuery<FavouriteMap>({
    queryKey: FAVOURITE_MAP_QUERY_KEY,
    queryFn: getMyFavouriteMap,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
