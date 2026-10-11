export interface FoodPlace {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  distanceKm: number;
  address: string;
  latitude: number;
  longitude: number;
}

export interface FoodPlaceQuery {
  page: number;
  pageSize: number;
  query?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  total: number;
}
