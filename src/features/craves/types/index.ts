export interface FoodCrave {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string;
  videoUrl: string;
  thumbnailUrl: string;
  caption: string;
  placeId: string;
  placeName: string;
  likesCount: number;
  commentsCount: number;
}

export interface FoodCraveQuery {
  page: number;
  pageSize: number;
  tag?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  total: number;
}
