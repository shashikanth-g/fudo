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

/**
 * Maps place submission error messages to user-friendly copy.
 */
export function mapPlaceErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('daily place submission limit reached') || lower.includes('limit reached')) {
    return strings.addPlace.errors.dailyLimit;
  }
  if (lower.includes('must be uploaded through fudo')) {
    return strings.addPlace.errors.photoUploadFailed;
  }
  if (lower.includes('between 2 and 80')) {
    return strings.addPlace.errors.nameRequired;
  }
  if (lower.includes('invalid place type')) {
    return strings.addPlace.errors.placeTypeRequired;
  }
  if (lower.includes('only food owner accounts can add or claim places')) {
    return strings.addPlace.errors.ownerOnly;
  }
  if (lower.includes('invalid opening hours')) {
    return strings.addPlace.errors.invalidHours;
  }
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }
  return strings.addPlace.errors.generic;
}

/**
 * Searches for nearby approved places with similar names to detect duplicates.
 */
export async function findSimilarPlaces(params: {
  name: string;
  lat: number;
  lng: number;
  radiusM?: number;
}): Promise<import('@/types/database').FindSimilarPlacesResult[]> {
  try {
    const { data, error } = await supabase.rpc('find_similar_places', {
      p_name: params.name,
      p_lat: params.lat,
      p_lng: params.lng,
      p_radius_m: params.radiusM ?? 150,
    });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as import('@/types/database').FindSimilarPlacesResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.addPlace.errors.generic);
  }
}

/**
 * Submits a new place for administrator review via submit_place RPC.
 */
export async function submitPlace(
  params: import('@/types/database').SubmitPlaceParams
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('submit_place', params);

    if (error) {
      throw new Error(mapPlaceErrorMessage(error.message));
    }

    return data as string;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.addPlace.errors.generic);
  }
}

/**
 * Fetches places submitted or owned by current user (paginated 20, newest first).
 */
export async function getMyPlaces(
  pageOffset = 0,
  pageSize = 20
): Promise<import('@/types/database').MyPlaceItem[]> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return [];
    }

    const { data, error } = await supabase
      .from('places')
      .select('id, name, place_type, status, owner_id, cover_url, created_at')
      .or(`created_by.eq.${user.id},owner_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .range(pageOffset, pageOffset + pageSize - 1);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as import('@/types/database').MyPlaceItem[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.myPlaces.errorLoading);
  }
}
