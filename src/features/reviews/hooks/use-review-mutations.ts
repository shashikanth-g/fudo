import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createReview, deleteReview, updateReview } from '../api';
import {
  CreateReviewParams,
  ReviewData,
  UpdateReviewParams,
} from '../types';

export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation<ReviewData, Error, CreateReviewParams>({
    mutationFn: params => createReview(params),
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      queryClient.invalidateQueries({ queryKey: ['placeReviews'] });
      queryClient.invalidateQueries({ queryKey: ['myReview', data.place_id] });
      queryClient.invalidateQueries({ queryKey: ['nearbyPlaces'] });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}

export function useUpdateReview() {
  const queryClient = useQueryClient();

  return useMutation<ReviewData, Error, UpdateReviewParams>({
    mutationFn: params => updateReview(params),
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      queryClient.invalidateQueries({ queryKey: ['placeReviews'] });
      queryClient.invalidateQueries({ queryKey: ['myReview', data.place_id] });
      queryClient.invalidateQueries({ queryKey: ['nearbyPlaces'] });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}

export function useDeleteReview(placeId?: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: reviewId => deleteReview(reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['placeDetails'] });
      queryClient.invalidateQueries({ queryKey: ['placeReviews'] });
      if (placeId) {
        queryClient.invalidateQueries({ queryKey: ['myReview', placeId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ['myReview'] });
      }
      queryClient.invalidateQueries({ queryKey: ['nearbyPlaces'] });
      queryClient.invalidateQueries({ queryKey: ['myFavourites'] });
    },
  });
}
