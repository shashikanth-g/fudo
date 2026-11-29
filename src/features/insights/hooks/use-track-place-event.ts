import { useCallback } from 'react';
import { useSession } from '@/features/auth';
import { trackPlaceEvent as apiTrackPlaceEvent } from '../api';
import { PlaceEventType } from '../types';

/**
 * Reusable hook for fire-and-forget place telemetry tracking.
 * - Checks if user is authenticated (never sends when signed out)
 * - Safe session deduplication (30m for view, 5m for directions/share)
 * - Never blocks UI, never throws, never displays an error
 */
export function useTrackPlaceEvent() {
  const { user } = useSession();
  const userId = user?.id;

  const track = useCallback(
    (placeId: string | null | undefined, event: PlaceEventType) => {
      if (!userId || !placeId) return;

      // Fire and forget
      void apiTrackPlaceEvent(placeId, event);
    },
    [userId]
  );

  return {
    track,
    trackPlaceEvent: track,
  };
}
