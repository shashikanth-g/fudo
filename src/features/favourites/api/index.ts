import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  FavouriteListType,
  FavouriteMap,
  GetMyFavouritesResult,
  ListMyFavouritesParams,
} from '../types';

/**
 * Maps raw database and network errors to friendly user-facing copy.
 */
function mapErrorMessage(rawMessage: string, fallback: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('limit reached') || lower.includes('500')) {
    return strings.favourites.limitReached;
  }
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }
  return fallback;
}

/**
 * Fetches the user's paginated favourites via get_my_favourites RPC.
 */
export async function listMyFavourites({
  listType = null,
  lat = null,
  lng = null,
  pageOffset = 0,
}: ListMyFavouritesParams): Promise<GetMyFavouritesResult[]> {
  try {
    const { data, error } = await supabase.rpc('get_my_favourites', {
      p_list_type: listType,
      p_lat: lat,
      p_lng: lng,
      p_page_size: 20,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.favourites.errorLoading));
    }

    return (data ?? []) as GetMyFavouritesResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.favourites.errorLoading);
  }
}

/**
 * Loads a lightweight dictionary of place_id -> list_type for the authenticated user.
 * Max 500 rows enforced by the database trigger.
 */
export async function getMyFavouriteMap(): Promise<FavouriteMap> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {};
    }

    const { data, error } = await supabase
      .from('favourites')
      .select('place_id, list_type')
      .eq('user_id', user.id);

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.favourites.errorLoading));
    }

    const favouriteMap: FavouriteMap = {};
    for (const row of data ?? []) {
      favouriteMap[row.place_id] = row.list_type as FavouriteListType;
    }

    return favouriteMap;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.favourites.errorLoading);
  }
}

/**
 * Saves or updates a place in the current user's favourites.
 */
export async function saveFavourite(
  placeId: string,
  listType: FavouriteListType
): Promise<void> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error(strings.auth.errors.networkError);
    }

    const { error } = await supabase.from('favourites').upsert(
      {
        user_id: user.id,
        place_id: placeId,
        list_type: listType,
      },
      { onConflict: 'user_id,place_id' }
    );

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.favourites.errorSaving));
    }
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.favourites.errorSaving);
  }
}

/**
 * Removes a place from the current user's favourites.
 */
export async function removeFavourite(placeId: string): Promise<void> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error(strings.auth.errors.networkError);
    }

    const { error } = await supabase
      .from('favourites')
      .delete()
      .eq('user_id', user.id)
      .eq('place_id', placeId);

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.favourites.errorRemoving));
    }
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.favourites.errorRemoving);
  }
}
