import {
  AddPostCommentParams,
  DeletePostCommentParams,
  GetPostCommentsParams,
  PostComment,
  PostCommentItem,
  PostCommentStatus,
  PostLike,
  SetPostLikeParams,
} from '@/types/database';

export type {
  AddPostCommentParams,
  DeletePostCommentParams,
  GetPostCommentsParams,
  PostComment,
  PostCommentItem,
  PostCommentStatus,
  PostLike,
  SetPostLikeParams,
};

export interface ToggleLikeVariables {
  postId: string;
  liked: boolean;
}

export interface AddCommentVariables {
  postId: string;
  body: string;
}

export interface DeleteCommentVariables {
  commentId: string;
  postId: string;
}

