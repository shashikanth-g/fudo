import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { removeFavourite, saveFavourite } from '../api';
import { FavouriteListType, FavouriteMap } from '../types';

export function useSaveFavourite() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;
  const mapQueryKey = ['favouriteMap', userId] as const;

  return useMutation<
    void,
    Error,
    { placeId: string; listType: FavouriteListType },
    { previousMap?: FavouriteMap }
  >({
    mutationFn: ({ placeId, listType }) => saveFavourite(placeId, listType),
    onMutate: async ({ placeId, listType }) => {
      await queryClient.cancelQueries({ queryKey: mapQueryKey });
      const previousMap = queryClient.getQueryData<FavouriteMap>(mapQueryKey);

      queryClient.setQueryData<FavouriteMap>(mapQueryKey, old => ({
        ...(old ?? {}),
        [placeId]: listType,
      }));

      return { previousMap };
    },
    onError: (err, _variables, context) => {
      if (context?.previousMap) {
        queryClient.setQueryData(mapQueryKey, context.previousMap);
      }
      Alert.alert(strings.common.error, err.message || strings.favourites.errorSaving);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favouriteMap'] });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}

export function useRemoveFavourite() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;
  const mapQueryKey = ['favouriteMap', userId] as const;

  return useMutation<void, Error, string, { previousMap?: FavouriteMap }>({
    mutationFn: placeId => removeFavourite(placeId),
    onMutate: async placeId => {
      await queryClient.cancelQueries({ queryKey: mapQueryKey });
      const previousMap = queryClient.getQueryData<FavouriteMap>(mapQueryKey);

      queryClient.setQueryData<FavouriteMap>(mapQueryKey, old => {
        if (!old) return {};
        const next = { ...old };
        delete next[placeId];
        return next;
      });

      return { previousMap };
    },
    onError: (err, _variables, context) => {
      if (context?.previousMap) {
        queryClient.setQueryData(mapQueryKey, context.previousMap);
      }
      Alert.alert(strings.common.error, err.message || strings.favourites.errorRemoving);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favouriteMap'] });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}
