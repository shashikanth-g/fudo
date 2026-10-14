import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SubmitPlaceParams } from '@/types/database';
import { submitPlace } from '../api';

/**
 * Mutation hook for submitting a new food place for review.
 * Automatically invalidates my-places and place search feeds on success.
 */
export function useSubmitPlace() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, SubmitPlaceParams>({
    mutationFn: submitPlace,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-places'] });
      void queryClient.invalidateQueries({ queryKey: ['places'] });
      void queryClient.invalidateQueries({ queryKey: ['search_places'] });
    },
  });
}
