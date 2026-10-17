import { useMutation, useQueryClient } from '@tanstack/react-query';
import { replyToReview } from '../api';
import { OwnerReplyToReviewParams } from '../types';

export interface OwnerReplyVariables {
  placeId: string;
  params: OwnerReplyToReviewParams;
}

/**
 * Mutation hook for posting or editing an official business reply to a customer review.
 * Invalidates place reviews, owned places (unreplied counter), and place details.
 */
export function useOwnerReplyToReview() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, OwnerReplyVariables>({
    mutationFn: async ({ params }) => {
      await replyToReview(params);
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['placeReviews', variables.placeId] });
      void queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
      void queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
    },
  });
}
