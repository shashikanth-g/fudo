import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AdminReviewClaimParams,
  AdminReviewPlaceParams,
  AdminReviewSuggestionParams,
  AdminSetVerifiedParams,
} from '@/types/database';
import {
  reviewAdminClaim,
  reviewAdminPlace,
  reviewAdminSuggestion,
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
      queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
      queryClient.invalidateQueries({ queryKey: ['owned-places'] });
      queryClient.invalidateQueries({ queryKey: ['owner'] });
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
      queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
      queryClient.invalidateQueries({ queryKey: ['owned-places'] });
      queryClient.invalidateQueries({ queryKey: ['owner'] });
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

/**
 * Mutation hook for reviewing (done, dismissed, new) a user place suggestion.
 */
export function useAdminReviewSuggestion() {
  const queryClient = useQueryClient();

  return useMutation<string, Error, AdminReviewSuggestionParams>({
    mutationFn: reviewAdminSuggestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
    },
  });
}
