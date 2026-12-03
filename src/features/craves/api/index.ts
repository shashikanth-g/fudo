import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { CravesFeedItem, CravesFeedScope } from '../types';

export interface GetCravesFeedApiParams {
  scope: CravesFeedScope;
  lat?: number | null;
  lng?: number | null;
  radiusM?: number;
  pageOffset?: number;
  asOf?: string | null;
}

export function mapCravesErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('location required for nearby feed')) {
      return strings.craves.locationBanner;
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('offline')
    ) {
      return strings.craves.offlineNotice;
    }
    if (msg.includes('invalid feed scope')) {
      return strings.craves.loadError;
    }
    return err.message;
  }
  return strings.craves.loadError;
}

export async function getCravesFeed({
  scope,
  lat = null,
  lng = null,
  radiusM = 25000,
  pageOffset = 0,
  asOf = null,
}: GetCravesFeedApiParams): Promise<CravesFeedItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_craves_feed', {
      p_scope: scope,
      p_lat: lat,
      p_lng: lng,
      p_radius_m: radiusM,
      p_page_size: 10,
      p_page_offset: pageOffset,
      p_as_of: asOf,
    });

    if (error) {
      throw error;
    }

    return (data as CravesFeedItem[]) ?? [];
  } catch (err) {
    throw new Error(mapCravesErrorMessage(err));
  }
}
