import { CravesFeedItem, CravesFeedScope, GetCravesFeedParams } from '@/types/database';

export type { CravesFeedItem, CravesFeedScope, GetCravesFeedParams };

export interface FeedItemProps {
  item: CravesFeedItem;
  isActive: boolean;
  itemHeight: number;
  onOpenPlace: (placeId: string) => void;
  onOpenPost: (postId: string) => void;
  onOpenFavouriteSheet: (placeId: string, placeName: string) => void;
  onOpenCommentsSheet: (postId: string, commentCount: number) => void;
  onToggleYum?: (postId: string, liked: boolean) => void;
  /** @deprecated use onToggleYum */
  onToggleLike?: (postId: string, liked: boolean) => void;
  onPressShare?: (item: CravesFeedItem) => void;
  onPressOptions?: (item: CravesFeedItem) => void;
}
