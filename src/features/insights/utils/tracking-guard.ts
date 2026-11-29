import { PlaceEventType } from '../types';

/**
 * Session in-memory cache to prevent duplicate telemetry tracking calls.
 * 'view': 30 minutes cooldown
 * 'directions' and 'share': 5 minutes cooldown
 */
const VIEW_COOLDOWN_MS = 30 * 60 * 1000;
const ACTION_COOLDOWN_MS = 5 * 60 * 1000;

const sessionEventTimestamps = new Map<string, number>();

export function shouldTrackEvent(placeId: string, event: PlaceEventType): boolean {
  if (!placeId || !event) return false;

  const key = `${placeId}:${event}`;
  const now = Date.now();
  const lastTime = sessionEventTimestamps.get(key);

  const cooldown = event === 'view' ? VIEW_COOLDOWN_MS : ACTION_COOLDOWN_MS;

  if (lastTime != null && now - lastTime < cooldown) {
    return false;
  }

  sessionEventTimestamps.set(key, now);
  return true;
}

export function clearTrackingGuard(): void {
  sessionEventTimestamps.clear();
}
