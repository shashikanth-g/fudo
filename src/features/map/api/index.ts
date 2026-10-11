import { FoodPlace, FoodPlaceQuery, PaginatedResponse } from '../types';

/**
 * Data access layer for food places / map search.
 * Decoupled from UI so backend or mock provider can be swapped cleanly.
 */
export async function fetchNearbyPlaces(
  _params: FoodPlaceQuery
): Promise<PaginatedResponse<FoodPlace>> {
  // Stubbed data layer following pagination rule
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
