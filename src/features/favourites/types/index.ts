import { FavouriteListType, GetMyFavouritesResult } from '@/types/database';

export type { FavouriteListType, GetMyFavouritesResult };

/**
 * Lightweight map of place_id -> list_type for instant status checks across the app.
 */
export type FavouriteMap = Record<string, FavouriteListType>;

export interface ListMyFavouritesParams {
  listType?: FavouriteListType | null;
  lat?: number | null;
  lng?: number | null;
  pageOffset?: number;
}
