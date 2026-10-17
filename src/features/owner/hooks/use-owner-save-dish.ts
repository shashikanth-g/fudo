import { useMutation, useQueryClient } from '@tanstack/react-query';
import { saveDish } from '../api';
import { OwnerSaveDishParams } from '../types';

/**
 * Mutation hook for adding or updating a dish on an owned place's menu.
 * Invalidates place dishes, place details, and owned places caches.
 */
export function useOwnerSaveDish() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, OwnerSaveDishParams>({
    mutationFn: saveDish,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['placeDishes', variables.p_place_id] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      void queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
    },
  });
}
