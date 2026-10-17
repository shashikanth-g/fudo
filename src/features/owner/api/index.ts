import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  GetMyOwnedPlacesResult,
  OwnerDeleteReplyParams,
  OwnerRemoveDishParams,
  OwnerReplyToReviewParams,
  OwnerSaveDishParams,
  PlaceTimings,
  UpdateMyPlaceParams,
} from '../types';

/**
 * Maps database and network errors to friendly user-facing messages.
 */
function mapErrorMessage(rawMessage: string, fallback: string): string {
  const lower = rawMessage.toLowerCase();

  if (lower.includes('network') || lower.includes('fetch failed') || lower.includes('failed to fetch')) {
    return strings.auth.errors.networkError;
  }
  if (lower.includes('only the place owner can reply')) {
    return strings.owner.manage.errors.notOwner;
  }
  if (lower.includes('dish limit reached')) {
    return strings.owner.manage.errors.dishLimitReached;
  }
  if (lower.includes('place name must be between')) {
    return strings.owner.manage.errors.nameLength;
  }
  if (lower.includes('dish name must be between')) {
    return strings.owner.manage.errors.dishNameLength;
  }
  if (lower.includes('reply must be between')) {
    return strings.owner.manage.errors.replyLength;
  }
  if (lower.includes('not authorized') || lower.includes('42501')) {
    return strings.owner.manage.errors.notOwner;
  }

  return rawMessage || fallback;
}

/**
 * Fetches all places owned by the authenticated user along with unreplied review counts and timings.
 */
export async function getMyOwnedPlaces(): Promise<GetMyOwnedPlacesResult[]> {
  try {
    const { data, error } = await supabase.rpc('get_my_owned_places');

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }

    const items = (data as GetMyOwnedPlacesResult[]) ?? [];
    if (items.length === 0) return [];

    // Best-effort fetch timings for owned places so we can remind owners of missing hours
    try {
      const ids = items.map((p) => p.id);
      const { data: placesData } = await supabase
        .from('places')
        .select('id, timings')
        .in('id', ids);

      if (placesData && placesData.length > 0) {
        const timingsMap = new Map<string, PlaceTimings | null>();
        for (const p of placesData) {
          timingsMap.set(p.id, (p.timings as unknown as PlaceTimings) || null);
        }
        return items.map((item) => ({
          ...item,
          timings: timingsMap.get(item.id) ?? item.timings ?? null,
        }));
      }
    } catch {
      // Return items without enriched timings if query fails
    }

    return items;
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}

/**
 * Updates a place's editable details. Strictly touches only allowed columns.
 */
export async function updateMyPlace(
  placeId: string,
  updates: UpdateMyPlaceParams
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {};

    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.description !== undefined) {
      payload.description = updates.description ? updates.description.trim() : null;
    }
    if (updates.address !== undefined) {
      payload.address = updates.address ? updates.address.trim() : null;
    }
    if (updates.place_type !== undefined) payload.place_type = updates.place_type;
    if (updates.price_tier !== undefined) payload.price_tier = updates.price_tier;
    if (updates.diet_type !== undefined) payload.diet_type = updates.diet_type;
    if (updates.timings !== undefined) payload.timings = updates.timings;
    if (updates.cover_url !== undefined) payload.cover_url = updates.cover_url;

    const { error } = await supabase
      .from('places')
      .update(payload)
      .eq('id', placeId);

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}

/**
 * Adds or updates a dish for the specified place via owner_save_dish RPC.
 */
export async function saveDish(params: OwnerSaveDishParams): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('owner_save_dish', {
      p_place_id: params.p_place_id,
      p_dish_name: params.p_dish_name.trim(),
      p_price_tier: params.p_price_tier ?? null,
      p_is_popular: params.p_is_popular ?? true,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }

    return data as string;
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}

/**
 * Removes a dish from a place's menu via owner_remove_dish RPC.
 */
export async function removeDish(params: OwnerRemoveDishParams): Promise<void> {
  try {
    const { error } = await supabase.rpc('owner_remove_dish', {
      p_place_id: params.p_place_id,
      p_dish_id: params.p_dish_id,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}

/**
 * Posts or updates an official business reply to a customer review via owner_reply_to_review RPC.
 */
export async function replyToReview(params: OwnerReplyToReviewParams): Promise<void> {
  try {
    const { error } = await supabase.rpc('owner_reply_to_review', {
      p_review_id: params.p_review_id,
      p_body: params.p_body.trim(),
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}

/**
 * Deletes an owner's official reply from a review via owner_delete_reply RPC.
 */
export async function deleteReply(params: OwnerDeleteReplyParams): Promise<void> {
  try {
    const { error } = await supabase.rpc('owner_delete_reply', {
      p_review_id: params.p_review_id,
    });

    if (error) {
      throw new Error(mapErrorMessage(error.message, strings.owner.manage.errors.generic));
    }
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(strings.owner.manage.errors.generic);
  }
}
