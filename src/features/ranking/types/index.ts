export type FeedPostMediaType = 'photo' | 'video' | string;

export interface FeedViewTrackerItem {
  postId: string;
  authorId: string;
  mediaType: FeedPostMediaType;
}

export interface UseFeedViewTrackerParams {
  activeItem: FeedViewTrackerItem | null;
  isActiveAllowed: boolean;
  isVideoPlaying: boolean;
  sessionKey?: string;
}
