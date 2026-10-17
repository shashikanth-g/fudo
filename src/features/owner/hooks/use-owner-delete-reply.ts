import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteReply } from '../api';
import { OwnerDeleteReplyParams } from '../types';

export interface OwnerDeleteReplyVariables {
  placeId: string;
  params: OwnerDeleteReplyParams;
}

/**
 * Mutation hook for deleting an owner reply from a review.
 * Invalidates place reviews, owned places, and place details.
 */
export function useOwnerDeleteReply() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, OwnerDeleteReplyVariables>({
    mutationFn: async ({ params }) => {
      await deleteReply(params);
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['placeReviews', variables.placeId] });
      void queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
    },
  });
}
