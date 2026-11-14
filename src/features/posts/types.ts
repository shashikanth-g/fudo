import { Post, PostMediaType, PostStatus } from '@/types/database';

export type { PostStatus };

export interface PostWithPlace extends Post {
  places: {
    name: string;
  } | null;
}

export interface PostAuthor {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified?: boolean;
}

export interface PostDetails extends Post {
  places: {
    name: string;
  } | null;
  profiles: PostAuthor | null;
}

export interface CreatePostParams {
  placeId: string;
  mediaType: PostMediaType;
  mediaUrls: string[];
  thumbnailUrl?: string | null;
  caption?: string | null;
  dishName?: string | null;
}

export interface UpdatePostParams {
  caption?: string | null;
  dish_name?: string | null;
}
