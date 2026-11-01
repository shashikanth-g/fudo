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

