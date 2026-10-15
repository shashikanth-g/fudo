import { DietType, PlaceType, PriceTier } from '@/types/database';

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

export const DIET_TYPE_LABELS: Record<DietType, string> = {
  veg: 'Veg',
  non_veg: 'Non-veg',
  both: 'Both',
};

export interface CategoryOption {
  id: PlaceType | 'all';
  label: string;
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
  { id: 'all', label: 'All' },
  { id: 'street_food', label: 'Street Food' },
  { id: 'cafe', label: 'Cafe' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'resto_bar', label: 'Resto-bar' },
  { id: 'bakery_desserts', label: 'Bakery & Desserts' },
  { id: 'beverages', label: 'Beverages' },
  { id: 'fast_food', label: 'Fast Food' },
];

export interface DietOption {
  id: 'veg' | 'non_veg' | 'both';
  label: string;
}

export const DIET_OPTIONS: DietOption[] = [
  { id: 'veg', label: 'Veg' },
  { id: 'non_veg', label: 'Non-veg' },
  { id: 'both', label: 'Both' },
];

export interface RatingOption {
  id: number;
  label: string;
}

export const RATING_OPTIONS: RatingOption[] = [
  { id: 0, label: 'Any' },
  { id: 3.5, label: '3.5+' },
  { id: 4, label: '4+' },
  { id: 4.5, label: '4.5+' },
];
