import {
  DietType,
  GetMyOwnedPlacesResult,
  OwnerDeleteReplyParams,
  OwnerRemoveDishParams,
  OwnerReplyToReviewParams,
  OwnerSaveDishParams,
  PlaceStatus,
  PlaceTimings,
  PlaceType,
  PriceTier,
} from '@/types/database';

export type {
  DietType,
  GetMyOwnedPlacesResult,
  OwnerDeleteReplyParams,
  OwnerRemoveDishParams,
  OwnerReplyToReviewParams,
  OwnerSaveDishParams,
  PlaceStatus,
  PlaceTimings,
  PlaceType,
  PriceTier,
};

export interface UpdateMyPlaceParams {
  name?: string;
  description?: string | null;
  address?: string | null;
  place_type?: PlaceType;
  price_tier?: PriceTier | null;
  diet_type?: DietType | null;
  timings?: PlaceTimings | null;
  cover_url?: string | null;
}

export type ManagePlaceTab = 'details' | 'hours' | 'dishes' | 'reviews' | 'insights';
