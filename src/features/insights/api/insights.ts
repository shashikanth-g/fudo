import { supabase } from '@/lib/supabase';
import {
  OwnerInsightsOverviewRow,
  PlaceEventType,
  PlaceInsightsDailyRow,
  PlaceInsightsSummaryRow,
  PlaceTopPostRow,
  PlaceViewHoursRow,
} from '../types';
import { shouldTrackEvent } from '../utils/tracking-guard';

/**
 * Telemetry event recorder.
 * FIRE AND FORGET:
 * - Never awaited by UI code
 * - Never shows an error to user
 * - Never throws (catches everything)
 * - In __DEV__ console.warn the event and any error
 * - In-memory guard per session skips sending the same (placeId, event) within
 *   30 minutes for 'view' and 5 minutes for 'directions' and 'share'.
 */
export async function trackPlaceEvent(
  placeId: string,
  event: PlaceEventType
): Promise<void> {
  if (!placeId || !event) return;

  // Session-level deduplication guard
  if (!shouldTrackEvent(placeId, event)) {
    return;
  }

  try {
    if (__DEV__) {
      console.warn(`[Insights] Tracking telemetry event: ${event} for place: ${placeId}`);
    }

    const { error } = await supabase.rpc('track_place_event', {
      p_place_id: placeId,
      p_event: event,
    });

    if (error) {
      if (__DEV__) {
        console.warn(`[Insights] track_place_event error:`, error);
      }
    }
  } catch (err) {
    if (__DEV__) {
      console.warn(`[Insights] Unexpected error tracking event:`, err);
    }
  }
}

/**
 * Fetches the 10 core insight metrics comparing current and previous periods.
 */
export async function getPlaceInsightsSummary(
  placeId: string,
  days: number = 7
): Promise<PlaceInsightsSummaryRow[]> {
  const { data, error } = await supabase.rpc('get_place_insights_summary', {
    p_place_id: placeId,
    p_days: days,
  });

  if (error) {
    throw error;
  }

  return (data as PlaceInsightsSummaryRow[]) ?? [];
}

/**
 * Fetches day-by-day metrics in the Asia/Kolkata timezone.
 */
export async function getPlaceInsightsDaily(
  placeId: string,
  days: number = 7
): Promise<PlaceInsightsDailyRow[]> {
  const { data, error } = await supabase.rpc('get_place_insights_daily', {
    p_place_id: placeId,
    p_days: days,
  });

  if (error) {
    throw error;
  }

  return (data as PlaceInsightsDailyRow[]) ?? [];
}

/**
 * Fetches 24-hour distribution of views in the Asia/Kolkata timezone.
 */
export async function getPlaceViewHours(
  placeId: string,
  days: number = 7
): Promise<PlaceViewHoursRow[]> {
  const { data, error } = await supabase.rpc('get_place_view_hours', {
    p_place_id: placeId,
    p_days: days,
  });

  if (error) {
    throw error;
  }

  return (data as PlaceViewHoursRow[]) ?? [];
}

/**
 * Fetches top posts tagged with this place during the analytical period.
 */
export async function getPlaceTopPosts(
  placeId: string,
  days: number = 7,
  limit: number = 5
): Promise<PlaceTopPostRow[]> {
  const { data, error } = await supabase.rpc('get_place_top_posts', {
    p_place_id: placeId,
    p_days: days,
    p_limit: limit,
  });

  if (error) {
    throw error;
  }

  return (data as PlaceTopPostRow[]) ?? [];
}

/**
 * Fetches multi-place overview metrics for all owned approved places.
 */
export async function getOwnerInsightsOverview(
  days: number = 7
): Promise<OwnerInsightsOverviewRow[]> {
  const { data, error } = await supabase.rpc('get_owner_insights_overview', {
    p_days: days,
  });

  if (error) {
    throw error;
  }

  return (data as OwnerInsightsOverviewRow[]) ?? [];
}
