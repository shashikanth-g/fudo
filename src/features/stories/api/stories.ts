import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  CreateOwnerStoryParams,
  CreateStoryParams,
  DeleteMyStoryParams,
  GetNearbyOwnerStoriesParams,
  GetPlacesStoryStatusParams,
  GetStoryFeedParams,
  GetStoryViewersParams,
  GetUserStoriesParams,
  MarkStoryViewedParams,
  NearbyOwnerStoryItem,
  PlaceStoryStatusItem,
  StoryFeedItem,
  StoryLabel,
  StoryMediaType,
  StoryViewerItem,
  UserStoryItem,
} from '../types';

/**
 * Translates server/RPC exceptions and network failures into user-facing copy.
 */
export function mapStoryErrorMessage(error: unknown): string {
  if (!error) return strings.stories.errors.generic;

  const rawMsg =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? error.message
      : String((error as { message?: string })?.message || '');

  const lower = rawMsg.toLowerCase();

  if (
    lower.includes('network') ||
    lower.includes('offline') ||
    lower.includes('failed to fetch') ||
    lower.includes('connection')
  ) {
    return strings.stories.errors.offline;
  }

  if (lower.includes('only verified owners can post public stories')) {
    return strings.stories.errors.onlyVerifiedOwnersCanPost;
  }

  if (lower.includes('you can only post for your own places')) {
    return strings.stories.errors.onlyPostForOwnPlaces;
  }

  if (lower.includes('choose one of your places')) {
    return strings.stories.errors.chooseOneOfYourPlaces;
  }

  if (lower.includes('choose a label')) {
    return strings.stories.errors.chooseLabel;
  }

  if (lower.includes('daily owner story limit reached')) {
    return strings.stories.errors.dailyOwnerLimitReached;
  }

  if (lower.includes('daily story limit reached')) {
    return strings.stories.errors.dailyLimitReached;
  }

  if (lower.includes('location required')) {
    return strings.stories.errors.locationRequired;
  }

  if (lower.includes('story media must be uploaded through fudo')) {
    return strings.stories.errors.mediaMustBeUploadedThroughFudo;
  }

  if (lower.includes('invalid story media')) {
    return strings.stories.errors.invalidMedia;
  }

  if (lower.includes('caption is too long')) {
    return strings.stories.errors.captionTooLong;
  }

  if (lower.includes('that place is not available')) {
    return strings.stories.errors.placeNotAvailable;
  }

  if (lower.includes('story not found')) {
    return strings.stories.errors.storyNotFound;
  }

  if (lower.includes('only the author can see who viewed')) {
    return strings.stories.errors.onlyAuthorCanSeeViewers;
  }

  if (lower.includes('not signed in')) {
    return strings.stories.errors.notSignedIn;
  }

  return rawMsg || strings.stories.errors.generic;
}

/**
 * Fetches the story feed (authors with active unexpired stories).
 * Page size is capped at 50 on the server.
 */
export async function getStoryFeed(
  pageSize: number = 50,
  pageOffset: number = 0
): Promise<StoryFeedItem[]> {
  const params: GetStoryFeedParams = {
    p_page_size: pageSize,
    p_page_offset: pageOffset,
  };

  const { data, error } = await supabase.rpc('get_story_feed', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return (data as StoryFeedItem[]) || [];
}

/**
 * Fetches an author's active, unexpired stories ordered oldest first.
 */
export async function getUserStories(userId: string): Promise<UserStoryItem[]> {
  const params: GetUserStoriesParams = {
    p_user_id: userId,
  };

  const { data, error } = await supabase.rpc('get_user_stories', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return (data as UserStoryItem[]) || [];
}

/**
 * Marks a story as viewed by the signed-in user.
 * Idempotent, safe to fire repeatedly.
 */
export async function markStoryViewed(storyId: string): Promise<void> {
  const params: MarkStoryViewedParams = {
    p_story_id: storyId,
  };

  const { error } = await supabase.rpc('mark_story_viewed', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }
}

/**
 * Fetches paginated viewers for a story owned by the signed-in user.
 */
export async function getStoryViewers(
  storyId: string,
  pageOffset: number = 0,
  pageSize: number = 30
): Promise<StoryViewerItem[]> {
  const params: GetStoryViewersParams = {
    p_story_id: storyId,
    p_page_size: pageSize,
    p_page_offset: pageOffset,
  };

  const { data, error } = await supabase.rpc('get_story_viewers', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return (data as StoryViewerItem[]) || [];
}

export interface CreateStoryPayload {
  mediaType: StoryMediaType | string;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  placeId?: string | null;
}

/**
 * Creates a new story. Returns the created story UUID.
 */
export async function createStory(payload: CreateStoryPayload): Promise<string> {
  const params: CreateStoryParams = {
    p_media_type: payload.mediaType,
    p_media_url: payload.mediaUrl,
    p_thumbnail_url: payload.thumbnailUrl ?? null,
    p_caption: payload.caption ?? null,
    p_place_id: payload.placeId ?? null,
  };

  const { data, error } = await supabase.rpc('create_story', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return data as string;
}

export interface CreateOwnerStoryPayload {
  mediaType: StoryMediaType | string;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  placeId: string;
  label: StoryLabel | string;
}

/**
 * Creates a new public owner story for a place. Returns the created story UUID.
 */
export async function createOwnerStory(payload: CreateOwnerStoryPayload): Promise<string> {
  const params: CreateOwnerStoryParams = {
    p_media_type: payload.mediaType,
    p_media_url: payload.mediaUrl,
    p_thumbnail_url: payload.thumbnailUrl ?? null,
    p_caption: payload.caption ?? null,
    p_place_id: payload.placeId,
    p_label: payload.label,
  };

  const { data, error } = await supabase.rpc('create_owner_story', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return data as string;
}

export interface GetNearbyOwnerStoriesArgs {
  lat: number;
  lng: number;
  radiusM?: number;
}

/**
 * Fetches approved places within radius having active public owner stories.
 */
export async function getNearbyOwnerStories(
  args: GetNearbyOwnerStoriesArgs
): Promise<NearbyOwnerStoryItem[]> {
  const params: GetNearbyOwnerStoriesParams = {
    p_lat: args.lat,
    p_lng: args.lng,
    p_radius_m: args.radiusM ?? 10000,
    p_page_size: 20,
  };

  const { data, error } = await supabase.rpc('get_nearby_owner_stories', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return (data as NearbyOwnerStoryItem[]) || [];
}

/**
 * Fetches story indicator status for places in batch (up to 50 places).
 */
export async function getPlacesStoryStatus(
  placeIds: string[]
): Promise<PlaceStoryStatusItem[]> {
  if (!placeIds || placeIds.length === 0) {
    return [];
  }

  const params: GetPlacesStoryStatusParams = {
    p_place_ids: placeIds.slice(0, 50),
  };

  const { data, error } = await supabase.rpc('get_places_story_status', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }

  return (data as PlaceStoryStatusItem[]) || [];
}

/**
 * Soft-deletes a story owned by the signed-in user.
 */
export async function deleteStory(storyId: string): Promise<void> {
  const params: DeleteMyStoryParams = {
    p_story_id: storyId,
  };

  const { error } = await supabase.rpc('delete_my_story', params);

  if (error) {
    throw new Error(mapStoryErrorMessage(error));
  }
}
