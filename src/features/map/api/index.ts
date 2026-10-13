import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { Place, SearchPlacesResult, SearchSuggestionResult } from '@/types/database';
import { PlaceItem, SearchPlacesApiParams } from '../types';

/**
 * Data access layer for food places & map search.
 * Strictly decoupled from screens/UI.
 */

/**
 * Searches places near the given coordinates using the search_places RPC (Search v2).
 * Uses place_lat and place_lng directly from the RPC response.
 */
export async function searchPlaces({
  q,
  lat,
  lng,
  radiusM = 5000,
  types,
  tiers,
  diets,
  minRating = 0,
  openNow = false,
  pageSize = 20,
  pageOffset = 0,
}: SearchPlacesApiParams): Promise<PlaceItem[]> {
  try {
    const trimmedQ = q?.trim();
    const { data, error } = await supabase.rpc('search_places', {
      q: trimmedQ && trimmedQ.length > 0 ? trimmedQ : null,
      lat,
      lng,
      radius_m: radiusM,
      types: types && types.length > 0 ? types : null,
      tiers: tiers && tiers.length > 0 ? tiers : null,
      min_rating: minRating ?? 0,
      page_size: pageSize,
      page_offset: pageOffset,
      diets: diets && diets.length > 0 ? diets : null,
      open_now: openNow ?? false,
    });

    if (error) {
      throw new Error(mapPlacesErrorMessage(error.message));
    }

    const places = (data ?? []) as SearchPlacesResult[];

    return places.map(place => ({
      ...place,
      latitude: place.place_lat ?? undefined,
      longitude: place.place_lng ?? undefined,
    }));
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.map.errorLoading);
  }
}

/**
 * Autocomplete search suggestions for dishes and places.
 * Returns up to 8 matching items. Silently returns [] on failure.
 */
export async function searchSuggestions(q: string): Promise<SearchSuggestionResult[]> {
  try {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      return [];
    }

    const { data, error } = await supabase.rpc('search_suggestions', {
      q: trimmed,
      max_items: 8,
    });

    if (error) {
      return [];
    }

    return (data ?? []) as SearchSuggestionResult[];
  } catch {
    return [];
  }
}

/**
 * Fetches a single place by ID for the place detail screen.
 */
export async function getPlaceById(id: string): Promise<Place | null> {
  try {
    const { data, error } = await supabase
      .from('places')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(mapPlacesErrorMessage(error.message));
    }

    return data as Place | null;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.place.notFound);
  }
}

function mapPlacesErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch failed')) {
    return strings.auth.errors.networkError;
  }
  return strings.map.errorLoading;
}
