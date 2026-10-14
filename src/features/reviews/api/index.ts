import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  CreateReviewParams,
  ReviewData,
  UpdateReviewFields,
  UpdateReviewParams,
} from '../types';

/**
 * Maps PostgreSQL and Supabase errors to friendly user-facing messages.
 */
function mapReviewError(rawMessage: string, code?: string): string {
  const lower = rawMessage.toLowerCase();

  // Unique constraint violation (user already reviewed this place)
  if (code === '23505' || lower.includes('unique') || lower.includes('already exists')) {
    return strings.reviews.errors.alreadyReviewed;
  }

  // Owner review prevention trigger
  if (
    lower.includes('cannot review their own place') ||
    lower.includes('owners cannot review')
  ) {
    return strings.reviews.errors.ownerCannotReview;
  }

  // Daily rate limit trigger
  if (
    lower.includes('daily review limit reached') ||
    lower.includes('limit reached')
  ) {
    return strings.reviews.errors.dailyLimitReached;
  }

  // Network / fetch failure
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }

  return rawMessage || strings.reviews.errors.genericError;
}

/**
 * Fetches the current user's existing review for a place, or null if not yet reviewed.
 */
export async function getMyReview(placeId: string): Promise<ReviewData | null> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('place_id', placeId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      throw new Error(mapReviewError(error.message, error.code));
    }

    return data as ReviewData | null;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.reviews.errors.loadingError);
  }
}

/**
 * Creates a new review for a place.
 */
export async function createReview(
  params: CreateReviewParams
): Promise<ReviewData> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error(strings.auth.errors.networkError);
    }

    const trimmedBody = params.body?.trim();
    const body = trimmedBody ? trimmedBody : null;

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        place_id: params.placeId,
        user_id: user.id,
        rating: params.rating,
        taste: params.taste ? params.taste : null,
        value: params.value ? params.value : null,
        hygiene: params.hygiene ? params.hygiene : null,
        body,
        media_urls: params.media_urls ?? [],
      })
      .select()
      .single();

    if (error) {
      throw new Error(mapReviewError(error.message, error.code));
    }

    return data as ReviewData;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.reviews.errors.genericError);
  }
}

/**
 * Updates an existing review. Updates ONLY editable fields (never place_id or user_id).
 */
export function updateReview(
  reviewId: string,
  fields: UpdateReviewFields
): Promise<ReviewData>;
export function updateReview(
  params: UpdateReviewParams
): Promise<ReviewData>;
export async function updateReview(
  reviewIdOrParams: string | UpdateReviewParams,
  maybeFields?: UpdateReviewFields
): Promise<ReviewData> {
  const reviewId =
    typeof reviewIdOrParams === 'string'
      ? reviewIdOrParams
      : reviewIdOrParams.reviewId;
  const fields =
    typeof reviewIdOrParams === 'string'
      ? maybeFields ?? { rating: 0 }
      : reviewIdOrParams;

  try {
    const trimmedBody = fields.body?.trim();
    const body = trimmedBody ? trimmedBody : null;

    const updatePayload: Record<string, unknown> = {
      rating: fields.rating,
      taste: fields.taste ? fields.taste : null,
      value: fields.value ? fields.value : null,
      hygiene: fields.hygiene ? fields.hygiene : null,
      body,
    };

    if (fields.media_urls !== undefined) {
      updatePayload.media_urls = fields.media_urls;
    }

    const { data, error } = await supabase
      .from('reviews')
      .update(updatePayload)
      .eq('id', reviewId)
      .select()
      .single();

    if (error) {
      throw new Error(mapReviewError(error.message, error.code));
    }

    return data as ReviewData;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.reviews.errors.genericError);
  }
}

/**
 * Deletes a review by its ID.
 */
export async function deleteReview(reviewId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId);

    if (error) {
      throw new Error(mapReviewError(error.message, error.code));
    }
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.reviews.errors.genericDeleteError);
  }
}
