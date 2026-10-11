import { FoodReel, FoodReelQuery, PaginatedResponse } from '../types';

/**
 * Data access layer for food reels feed.
 * Decoupled from UI to enable swapping mock/real video providers.
 */
export async function fetchReelsFeed(_params: FoodReelQuery): Promise<PaginatedResponse<FoodReel>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
