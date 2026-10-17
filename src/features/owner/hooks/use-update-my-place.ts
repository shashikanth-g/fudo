import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deletePlaceCover } from '@/lib/media';
import { updateMyPlace } from '../api';
import { UpdateMyPlaceParams } from '../types';

export interface UpdateMyPlaceVariables {
  placeId: string;
  updates: UpdateMyPlaceParams;
  oldCoverUrl?: string | null;
}

/**
 * Mutation hook for updating place details.
 * Invalidates owned places, place details, dishes, reviews, and search feeds.
 * Deletes the old cover photo best-effort if a new cover photo was saved.
 */
export function useUpdateMyPlace() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateMyPlaceVariables>({
    mutationFn: async ({ placeId, updates }) => {
      await updateMyPlace(placeId, updates);
    },
    onSuccess: (_data, variables) => {
      // Invalidate all associated query caches
      void queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      void queryClient.invalidateQueries({ queryKey: ['placeDishes'] });
      void queryClient.invalidateQueries({ queryKey: ['placeReviews'] });
      void queryClient.invalidateQueries({ queryKey: ['places'] });
      void queryClient.invalidateQueries({ queryKey: ['nearbyPlaces'] });
      void queryClient.invalidateQueries({ queryKey: ['search_places'] });

      // Best-effort cleanup of previous cover photo if replaced
      if (
        variables.oldCoverUrl &&
        variables.updates.cover_url &&
        variables.oldCoverUrl !== variables.updates.cover_url
      ) {
        void deletePlaceCover(variables.oldCoverUrl);
      }
    },
  });
}
