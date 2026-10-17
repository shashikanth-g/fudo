import { useMutation, useQueryClient } from '@tanstack/react-query';
import { removeDish } from '../api';
import { OwnerRemoveDishParams } from '../types';

/**
 * Mutation hook for deleting a dish from an owned place's menu.
 * Invalidates place dishes, place details, and owned places caches.
 */
export function useOwnerRemoveDish() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, OwnerRemoveDishParams>({
    mutationFn: removeDish,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['placeDishes', variables.p_place_id] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      void queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
    },
  });
}
