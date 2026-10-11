export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string;
  bio: string;
  reviewsCount: number;
  favouritesCount: number;
  followersCount: number;
  followingCount: number;
}

export interface ActivityItem {
  id: string;
  type: 'review' | 'bookmark' | 'crave';
  title: string;
  timestamp: string;
}

export interface ProfileActivityQuery {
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
