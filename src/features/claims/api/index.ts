import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { ClaimPlaceParams, MyClaimItem } from '@/types/database';

/**
 * Maps claim error messages to user-friendly copy.
 */
export function mapClaimErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('already submitted a claim')) {
    return strings.claimPlace.errors.alreadyClaimed;
  }
  if (lower.includes('already has a verified owner')) {
    return strings.claimPlace.errors.alreadyOwned;
  }
  if (lower.includes('at least 10 characters')) {
    return strings.claimPlace.errors.noteTooShort;
  }
  if (lower.includes('maximum of 5 pending claims')) {
    return strings.claimPlace.errors.maxClaims;
  }
  if (lower.includes('place not found')) {
    return strings.claimPlace.errors.placeNotFound;
  }
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }
  return strings.claimPlace.errors.generic;
}

/**
 * Submits an ownership claim for an approved unowned place via claim_place RPC.
 */
export async function claimPlace(params: ClaimPlaceParams): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('claim_place', {
      p_place_id: params.p_place_id,
      p_note: params.p_note,
      p_contact_phone: params.p_contact_phone ?? null,
    });

    if (error) {
      throw new Error(mapClaimErrorMessage(error.message));
    }

    return data as string;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.claimPlace.errors.generic);
  }
}

/**
 * Fetches claims submitted by current user (paginated 20, newest first).
 */
export async function getMyClaims(
  pageOffset = 0,
  pageSize = 20
): Promise<MyClaimItem[]> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return [];
    }

    const { data, error } = await supabase
      .from('place_claims')
      .select('id, place_id, status, note, contact_phone, created_at, places(name, cover_url)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(pageOffset, pageOffset + pageSize - 1);

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []).map(row => {
      const placeObj = row.places as unknown as {
        name: string;
        cover_url: string | null;
      } | null;
      return {
        id: row.id,
        place_id: row.place_id,
        status: row.status,
        note: row.note,
        contact_phone: row.contact_phone,
        created_at: row.created_at,
        place_name: placeObj?.name ?? 'Place',
        place_cover_url: placeObj?.cover_url ?? null,
      };
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.myPlaces.errorLoading);
  }
}
