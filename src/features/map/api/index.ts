import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { Place, SearchPlacesResult } from '@/types/database';
import { PlaceItem, SearchPlacesApiParams } from '../types';
import { parsePostGisPoint } from '../utils';

/**
 * Data access layer for food places & map search.
 * Strictly decoupled from screens/UI.
 */

/**
 * Searches places near the given coordinates using the search_places RPC.
 */
export async function searchPlaces({
  lat,
  lng,
  radiusM = 5000,
  pageSize = 20,
  pageOffset = 0,
}: SearchPlacesApiParams): Promise<PlaceItem[]> {
  try {
    const { data, error } = await supabase.rpc('search_places', {
      q: null,
      lat,
      lng,
      radius_m: radiusM,
      page_size: pageSize,
      page_offset: pageOffset,
    });

    if (error) {
      throw new Error(mapPlacesErrorMessage(error.message));
    }

    const places = (data ?? []) as (SearchPlacesResult & {
      latitude?: number;
      longitude?: number;
      lat?: number;
      lng?: number;
    })[];

    if (places.length === 0) {
      return [];
    }

    // Check if coordinates are already returned by the RPC
    const needsLocationQuery = places.some(
      p => p.latitude === undefined && p.lat === undefined
    );

    let locationMap = new Map<string, { latitude: number; longitude: number }>();

    if (needsLocationQuery) {
      const ids = places.map(p => p.id);
      const { data: locData } = await supabase
        .from('places')
        .select('id, location')
        .in('id', ids);

      if (locData) {
        for (const row of locData) {
          const coords = parsePostGisPoint(row.location);
          if (coords) {
            locationMap.set(row.id, coords);
          }
        }
      }
    }

    return places.map(place => {
      const parsedCoords = locationMap.get(place.id);
      const latitude = place.latitude ?? place.lat ?? parsedCoords?.latitude;
      const longitude = place.longitude ?? place.lng ?? parsedCoords?.longitude;

      return {
        ...place,
        latitude,
        longitude,
      };
    });
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.map.errorLoading);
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
