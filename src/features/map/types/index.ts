import {
  DietType,
  PlaceType,
  PriceTier,
  SearchPlacesResult,
  SearchSuggestionResult,
} from '@/types/database';

export interface PlaceItem extends SearchPlacesResult {
  latitude?: number;
  longitude?: number;
}

export interface SearchPlacesApiParams {
  q?: string | null;
  lat: number;
  lng: number;
  radiusM?: number;
  types?: PlaceType[] | null;
  tiers?: PriceTier[] | null;
  diets?: DietType[] | null;
  minRating?: number;
  openNow?: boolean;
  pageSize?: number;
  pageOffset?: number;
}

export type CategoryFilterValue = PlaceType | 'all';

export interface MapFiltersState {
  query: string;
  selectedType: CategoryFilterValue;
  tiers: PriceTier[];
  diets: DietType[];
  minRating: number;
  openNow: boolean;
}

export type { SearchSuggestionResult };

export type LocationPermissionStatus = 'loading' | 'granted' | 'denied';

export interface UserLocationCoords {
  latitude: number;
  longitude: number;
  lat: number;
  lng: number;
}

export interface UserLocationResult {
  status: LocationPermissionStatus;
  coords: UserLocationCoords | null;
}
