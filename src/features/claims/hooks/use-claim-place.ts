import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClaimPlaceParams } from '@/types/database';
import { claimPlace } from '../api';

/**
 * Mutation hook for claiming an approved unowned food place.
 * Invalidates my-claims, place details, and places feeds on success.
 */
export function useClaimPlace() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, ClaimPlaceParams>({
    mutationFn: claimPlace,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['my-claims'] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails', variables.p_place_id] });
      void queryClient.invalidateQueries({ queryKey: ['places'] });
    },
  });
}
