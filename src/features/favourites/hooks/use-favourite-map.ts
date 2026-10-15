import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyFavouriteMap } from '../api';
import { FavouriteMap } from '../types';

export const FAVOURITE_MAP_QUERY_KEY = ['favouriteMap'] as const;

export function useFavouriteMap() {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<FavouriteMap>({
    queryKey: ['favouriteMap', userId],
    queryFn: () => {
      if (!userId) return Promise.resolve({});
      return getMyFavouriteMap();
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}
