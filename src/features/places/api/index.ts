import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  GetPlaceDetailsResult,
  GetPlaceReviewsResult,
  PlaceDishWithDetails,
  PriceTier,
} from '@/types/database';

/**
 * Maps error messages to user-friendly copy.
 */
function mapErrorMessage(rawMessage: string, fallback: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }
  return fallback;
}

/**
 * Fetches single place details via get_place_details RPC.
 * Returns null if not found or unauthorized via RLS.
 */
export async function getPlaceDetails(id: string): Promise<GetPlaceDetailsResult | null> {
  try {
    const { data, error } = await supabase.rpc('get_place_details', {
      p_place_id: id,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.place.errorLoading));
    }

    if (!data || data.length === 0) {
      return null;
    }

    return data[0] as GetPlaceDetailsResult;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.place.errorLoading);
  }
}

/**
 * Fetches popular and linked dishes for a food place from place_dishes.
 */
export async function getPlaceDishes(id: string): Promise<PlaceDishWithDetails[]> {
  try {
    const { data, error } = await supabase
      .from('place_dishes')
      .select('dish_id, price_tier, is_popular, dishes(name)')
      .eq('place_id', id)
      .order('is_popular', { ascending: false });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.place.errorLoading));
    }

    return (data ?? []).map(row => {
      const dishObj = row.dishes as unknown as { name: string } | null;
      return {
        dish_id: row.dish_id,
        name: dishObj?.name ?? 'Dish',
        price_tier: row.price_tier as PriceTier | null,
        is_popular: row.is_popular,
      };
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.place.errorLoading);
  }
}

/**
 * Fetches paginated reviews for a food place via get_place_reviews RPC.
 */
export async function getPlaceReviews(
  id: string,
  pageOffset = 0
): Promise<GetPlaceReviewsResult[]> {
  try {
    const { data, error } = await supabase.rpc('get_place_reviews', {
      p_place_id: id,
      p_page_size: 10,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.place.errorLoading));
    }

    return (data ?? []) as GetPlaceReviewsResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.place.errorLoading);
  }
}
