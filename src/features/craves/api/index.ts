import { FoodCrave, FoodCraveQuery, PaginatedResponse } from '../types';

/**
 * Data access layer for food craves feed.
 * Decoupled from UI to enable swapping mock/real video providers.
 */
export async function fetchCravesFeed(
  _params: FoodCraveQuery
): Promise<PaginatedResponse<FoodCrave>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
