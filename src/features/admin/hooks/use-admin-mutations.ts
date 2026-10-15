import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AdminReviewClaimParams,
  AdminReviewPlaceParams,
  AdminSetVerifiedParams,
} from '@/types/database';
import {
  reviewAdminClaim,
  reviewAdminPlace,
  setAdminVerified,
} from '../api';

/**
 * Mutation hook for reviewing (approve, reject, reopen) a place submission.
 * Awaits server result and invalidates overview, lists, and activity log.
 */
export function useAdminReviewPlace() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, AdminReviewPlaceParams>({
    mutationFn: reviewAdminPlace,
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-places'] });
      queryClient.invalidateQueries({ queryKey: ['admin-places'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['place-details'] });
      queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      queryClient.invalidateQueries({ queryKey: ['my-places'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
  });
}

/**
 * Mutation hook for reviewing (approve, reject) a place ownership claim.
 * Awaits server result and invalidates overview, claims, places, owners, and activity.
 */
export function useAdminReviewClaim() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, AdminReviewClaimParams>({
    mutationFn: reviewAdminClaim,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claims'] });
      queryClient.invalidateQueries({ queryKey: ['admin-places'] });
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['place-details'] });
      queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      queryClient.invalidateQueries({ queryKey: ['my-places'] });
      queryClient.invalidateQueries({ queryKey: ['my-claims'] });
    },
  });
}

/**
 * Mutation hook for setting or revoking a business owner's verified badge.
 * Awaits server result and invalidates overview, owners, profile, and activity.
 */
export function useAdminSetVerified() {
  const queryClient = useQueryClient();

  return useMutation<boolean, Error, AdminSetVerifiedParams>({
    mutationFn: setAdminVerified,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
