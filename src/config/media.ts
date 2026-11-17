/**
 * Configuration and constraints for review photo media handling.
 * Limits: max 5 photos per review, longest side 1600 px, JPEG quality 0.7.
 */
export const REVIEW_MEDIA_CONFIG = {
  maxPhotos: 5,
  maxDimensionPx: 1600,
  jpegQuality: 0.7,
  maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
  bucketName: 'review-media',
} as const;

export type ReviewMediaConfig = typeof REVIEW_MEDIA_CONFIG;

/**
 * Configuration and constraints for place cover photo handling.
 * Limits: 1 cover photo, longest side 1600 px, JPEG quality 0.7, 2 MB max.
 */
export const PLACE_MEDIA_CONFIG = {
  maxPhotos: 1,
  maxDimensionPx: 1600,
  jpegQuality: 0.7,
  maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
  bucketName: 'place-media',
} as const;

export type PlaceMediaConfig = typeof PLACE_MEDIA_CONFIG;

/**
 * Configuration and constraints for user profile avatar handling.
 * Limits: 1 photo, longest side 512 px, JPEG quality 0.8, 2 MB max after processing.
 */
export const AVATAR_MEDIA_CONFIG = {
  maxPhotos: 1,
  maxDimensionPx: 512,
  jpegQuality: 0.8,
  maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
  bucketName: 'avatars',
} as const;

export type AvatarMediaConfig = typeof AVATAR_MEDIA_CONFIG;

/**
 * Configuration and constraints for group chat avatar photo handling.
 * Limits: 1 photo, longest side 512 px, JPEG quality 0.8, 2 MB max after processing.
 */
export const GROUP_MEDIA_CONFIG = {
  maxPhotos: 1,
  maxDimensionPx: 512,
  jpegQuality: 0.8,
  maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
  bucketName: 'group-media',
} as const;

export type GroupMediaConfig = typeof GROUP_MEDIA_CONFIG;

/**
 * Configuration and constraints for post media handling.
 * Limits: max 5 photos or 1 video (up to 30s and 25 MB),
 * photo max 1600 px at quality 0.7, thumbnail max 720 px at quality 0.7,
 * caption max 300 chars, dish name max 60 chars.
 */
export const POST_MEDIA_CONFIG = {
  bucketName: 'post-media',
  maxPhotos: 5,
  maxVideoCount: 1,
  videoMaxDurationSeconds: 30,
  videoMaxFileSizeBytes: 26214400, // 25 MB
  photoMaxDimensionPx: 1600,
  photoJpegQuality: 0.7,
  thumbnailMaxDimensionPx: 720,
  thumbnailJpegQuality: 0.7,
  captionMaxLength: 300,
  dishNameMaxLength: 60,
} as const;

export type PostMediaConfig = typeof POST_MEDIA_CONFIG;

/**
 * Configuration and constraints for story media handling.
 * Limits: 1 photo or 1 video (up to 15s and 25 MB),
 * photo max 1600 px at quality 0.7, thumbnail max 720 px at quality 0.7,
 * caption max 150 chars, photo display time 5000 ms.
 */
export const STORY_MEDIA_CONFIG = {
  bucketName: 'story-media',
  videoMaxDurationSeconds: 15,
  videoMaxFileSizeBytes: 26214400, // 25 MB
  photoMaxDimensionPx: 1600,
  photoJpegQuality: 0.7,
  thumbnailMaxDimensionPx: 720,
  thumbnailJpegQuality: 0.7,
  captionMaxLength: 150,
  photoDisplayDurationMs: 5000,
} as const;

export type StoryMediaConfig = typeof STORY_MEDIA_CONFIG;


