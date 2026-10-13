import { strings } from '@/config';

/**
 * Calculates radius in meters from visible map latitude delta.
 * Formula: clamp(round(latitudeDelta * 111000 / 2), 1000, 20000) metres.
 */
export function calculateRadiusFromRegion(latitudeDelta: number): number {
  const calculated = Math.round((latitudeDelta * 111000) / 2);
  return Math.min(Math.max(calculated, 1000), 20000);
}

/**
 * Formats distance in meters into friendly km/m string using centralized strings.
 */
export function formatDistance(distanceM: number | null | undefined): string | null {
  if (distanceM == null || isNaN(distanceM)) return null;

  if (distanceM < 1000) {
    return `${Math.round(distanceM)} ${strings.map.metersUnit}`;
  }

  const inKm = (distanceM / 1000).toFixed(1);
  return `${inKm} ${strings.map.kilometersUnit}`;
}

export {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from './recent-searches';
