import { SearchPlacesResult } from '@/types/database';

export interface PlaceItem extends SearchPlacesResult {
  latitude?: number;
  longitude?: number;
}

export interface SearchPlacesApiParams {
  lat: number;
  lng: number;
  radiusM?: number;
  pageSize?: number;
  pageOffset?: number;
}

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
