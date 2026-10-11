import { ActivityItem, PaginatedResponse, ProfileActivityQuery, UserProfile } from '../types';

/**
 * Data access layer for user profile and activity history.
 * Decoupled from UI to enable swapping user auth/profile providers.
 */
export async function fetchUserProfile(): Promise<UserProfile> {
  return {
    id: 'user_1',
    name: 'Food Explorer',
    handle: '@foodie',
    avatarUrl: '',
    bio: 'Finding the most delectable dishes in town.',
    reviewsCount: 12,
    favouritesCount: 34,
    followersCount: 148,
    followingCount: 92,
  };
}

export async function fetchUserActivity(
  _params: ProfileActivityQuery
): Promise<PaginatedResponse<ActivityItem>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
