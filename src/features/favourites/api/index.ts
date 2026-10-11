import { FavouriteItem, FavouritesQuery, PaginatedResponse } from '../types';

/**
 * Data access layer for saved favourites.
 * Decoupled from UI to enable swapping local storage / cloud sync.
 */
export async function fetchFavourites(
  _params: FavouritesQuery
): Promise<PaginatedResponse<FavouriteItem>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
