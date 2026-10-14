import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { removeFavourite, saveFavourite } from '../api';
import { FavouriteListType, FavouriteMap } from '../types';
import { FAVOURITE_MAP_QUERY_KEY } from './use-favourite-map';

export function useSaveFavourite() {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    { placeId: string; listType: FavouriteListType },
    { previousMap?: FavouriteMap }
  >({
    mutationFn: ({ placeId, listType }) => saveFavourite(placeId, listType),
    onMutate: async ({ placeId, listType }) => {
      await queryClient.cancelQueries({ queryKey: FAVOURITE_MAP_QUERY_KEY });
      const previousMap = queryClient.getQueryData<FavouriteMap>(FAVOURITE_MAP_QUERY_KEY);

      queryClient.setQueryData<FavouriteMap>(FAVOURITE_MAP_QUERY_KEY, old => ({
        ...(old ?? {}),
        [placeId]: listType,
      }));

      return { previousMap };
    },
    onError: (err, _variables, context) => {
      if (context?.previousMap) {
        queryClient.setQueryData(FAVOURITE_MAP_QUERY_KEY, context.previousMap);
      }
      Alert.alert(strings.common.error, err.message || strings.favourites.errorSaving);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: FAVOURITE_MAP_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}

export function useRemoveFavourite() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string, { previousMap?: FavouriteMap }>({
    mutationFn: placeId => removeFavourite(placeId),
    onMutate: async placeId => {
      await queryClient.cancelQueries({ queryKey: FAVOURITE_MAP_QUERY_KEY });
      const previousMap = queryClient.getQueryData<FavouriteMap>(FAVOURITE_MAP_QUERY_KEY);

      queryClient.setQueryData<FavouriteMap>(FAVOURITE_MAP_QUERY_KEY, old => {
        if (!old) return {};
        const next = { ...old };
        delete next[placeId];
        return next;
      });

      return { previousMap };
    },
    onError: (err, _variables, context) => {
      if (context?.previousMap) {
        queryClient.setQueryData(FAVOURITE_MAP_QUERY_KEY, context.previousMap);
      }
      Alert.alert(strings.common.error, err.message || strings.favourites.errorRemoving);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: FAVOURITE_MAP_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}
