import { PlaceType, PriceTier } from '@/types/database';

export interface MapCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Default map center: Bengaluru (12.9716, 77.5946)
 */
export const DEFAULT_MAP_CENTER: MapCoordinates = {
  latitude: 12.9716,
  longitude: 77.5946,
};

export const DEFAULT_MAP_DELTA = {
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export const PLACE_TYPE_LABELS: Record<PlaceType, string> = {
  street_food: 'Street Food',
  restaurant: 'Restaurant',
  cafe: 'Cafe',
  resto_bar: 'Resto-bar',
  bakery_desserts: 'Bakery & Desserts',
  beverages: 'Beverages',
  fast_food: 'Fast Food',
};

export const PRICE_TIER_LABELS: Record<PriceTier, string> = {
  1: 'Under ₹50',
  2: '₹50-100',
  3: '₹100-200',
  4: '₹200-500',
  5: '₹500+',
};
