export interface FavouriteItem {
  id: string;
  placeId: string;
  placeName: string;
  category: string;
  savedAt: string;
  note?: string;
}

export interface FavouritesQuery {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  total: number;
}
