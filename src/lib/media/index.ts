import { Alert, Image as RNImage, Linking } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { createVideoPlayer } from 'expo-video';
import {
  AVATAR_MEDIA_CONFIG,
  GROUP_MEDIA_CONFIG,
  PLACE_MEDIA_CONFIG,
  POST_MEDIA_CONFIG,
  REVIEW_MEDIA_CONFIG,
  STORY_MEDIA_CONFIG,
  strings,
} from '@/config';
import { supabase } from '@/lib/supabase';

/**
 * Generates a collision-resistant unique file name without adding new dependencies.
 */
function generateRandomFileName(): string {
  const timestamp = Date.now();
  const randomPart1 = Math.random().toString(36).substring(2, 10);
  const randomPart2 = Math.random().toString(36).substring(2, 6);
  return `${timestamp}_${randomPart1}${randomPart2}`;
}

/**
 * Picks images from the media library (up to remaining count) with exif: false.
 * Handles permission denial with an alert and an "Open settings" action.
 */
export async function pickImages(maxCount: number): Promise<string[]> {
  if (maxCount <= 0) return [];

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    Alert.alert(
      strings.reviews.photoPermissionTitle,
      strings.reviews.photoPermissionMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reviews.openSettings,
          onPress: () => {
            void Linking.openSettings();
          },
        },
      ]
    );
    return [];
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: maxCount,
    exif: false,
    quality: 1,
  });

  if (result.canceled || !result.assets) {
    return [];
  }

  return result.assets.map(asset => asset.uri).slice(0, maxCount);
}

/**
 * Picks a single image from the media library with square aspect ratio.
 * Handles permission denial with an alert and an "Open settings" action.
 */
export async function pickSingleImage(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    Alert.alert(
      strings.reviews.photoPermissionTitle,
      strings.reviews.photoPermissionMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reviews.openSettings,
          onPress: () => {
            void Linking.openSettings();
          },
        },
      ]
    );
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: false,
    allowsEditing: true,
    aspect: [1, 1],
    exif: false,
    quality: 1,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  return result.assets[0].uri;
}

/**
 * Captures a photo using the device camera with exif: false.
 * Handles permission denial with an alert and an "Open settings" action.
 */
export async function takePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    Alert.alert(
      strings.reviews.cameraPermissionTitle,
      strings.reviews.cameraPermissionMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reviews.openSettings,
          onPress: () => {
            void Linking.openSettings();
          },
        },
      ]
    );
    return null;
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    exif: false,
    quality: 1,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  return result.assets[0].uri;
}

export interface ProcessImageOptions {
  maxDimensionPx?: number;
  jpegQuality?: number;
}

/**
 * Resizes the image and re-encodes as JPEG.
 * Converts iPhone HEIC photos and drops metadata such as GPS.
 */
export async function processImage(
  uri: string,
  options?: ProcessImageOptions
): Promise<{ uri: string; width: number; height: number }> {
  const maxDim = options?.maxDimensionPx ?? REVIEW_MEDIA_CONFIG.maxDimensionPx;
  const quality = options?.jpegQuality ?? REVIEW_MEDIA_CONFIG.jpegQuality;

  // Attempt to measure original dimensions
  const dimensions = await new Promise<{ width: number; height: number } | null>(
    resolve => {
      RNImage.getSize(
        uri,
        (width, height) => resolve({ width, height }),
        () => resolve(null)
      );
    }
  );

  const actions: ImageManipulator.Action[] = [];

  if (dimensions) {
    const { width, height } = dimensions;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        actions.push({ resize: { width: maxDim } });
      } else {
        actions.push({ resize: { height: maxDim } });
      }
    }
  } else {
    actions.push({ resize: { width: maxDim } });
  }

  const result = await ImageManipulator.manipulateAsync(
    uri,
    actions,
    {
      compress: quality,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
  };
}

/**
 * Derives the storage file path from a Supabase storage public URL.
 * Example: https://.../review-media/user_uuid/file.jpg -> user_uuid/file.jpg
 */
export function deriveStoragePathFromUrl(
  url: string,
  bucketName: string = REVIEW_MEDIA_CONFIG.bucketName
): string | null {
  const marker = `/${bucketName}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  const pathWithQuery = url.substring(index + marker.length);
  return pathWithQuery.split('?')[0] || null;
}

/**
 * Uploads an image to Supabase storage in the specified bucket:
 * 1. Processes image (resize <= 1600 px, re-encode as JPEG quality 0.7).
 * 2. Reads file via fetch() and arrayBuffer().
 * 3. Enforces 2 MB size limit.
 * 4. Uploads to `${userId}/${randomName}.jpg` with contentType image/jpeg.
 * 5. Returns the public URL.
 */
export async function uploadImage(
  uri: string,
  userId: string,
  bucketName: string = REVIEW_MEDIA_CONFIG.bucketName
): Promise<string> {
  const processed = await processImage(uri);

  const response = await fetch(processed.uri);
  if (!response.ok) {
    throw new Error(strings.reviews.errors.uploadFailed);
  }

  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength > REVIEW_MEDIA_CONFIG.maxFileSizeBytes) {
    throw new Error(strings.reviews.errors.fileTooLarge);
  }

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(bucketName)
    .upload(filePath, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || strings.reviews.errors.uploadFailed);
  }

  const { data: publicUrlData } = supabase.storage
    .from(bucketName)
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

/**
 * Uploads a review image to Supabase storage in the review-media bucket.
 */
export async function uploadReviewImage(
  uri: string,
  userId: string
): Promise<string> {
  return uploadImage(uri, userId, REVIEW_MEDIA_CONFIG.bucketName);
}

/**
 * Uploads a place cover image to Supabase storage in the place-media bucket.
 */
export async function uploadPlaceCover(
  uri: string,
  userId: string
): Promise<string> {
  return uploadImage(uri, userId, PLACE_MEDIA_CONFIG.bucketName);
}

/**
 * Removes review media files from Supabase storage (best-effort; failures ignored).
 */
export async function deleteReviewImages(urls: string[]): Promise<void> {
  if (!urls || urls.length === 0) return;

  try {
    const paths = urls
      .map(url => deriveStoragePathFromUrl(url))
      .filter((path): path is string => Boolean(path));

    if (paths.length > 0) {
      await supabase.storage
        .from(REVIEW_MEDIA_CONFIG.bucketName)
        .remove(paths);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}

/**
 * Removes a place cover image from Supabase storage (best-effort; failures ignored).
 */
export async function deletePlaceCover(url: string | null | undefined): Promise<void> {
  if (!url) return;

  try {
    const path = deriveStoragePathFromUrl(url);
    if (path) {
      await supabase.storage
        .from(PLACE_MEDIA_CONFIG.bucketName)
        .remove([path]);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}

/**
 * Uploads an avatar image to Supabase storage in the avatars bucket:
 * 1. Resizes to at most 512 px on longest side, JPEG quality 0.8.
 * 2. Rejects files over 2 MB after processing.
 * 3. Uploads to `${userId}/${randomName}.jpg`.
 * 4. Returns the public URL.
 */
export async function uploadAvatarImage(
  uri: string,
  userId: string
): Promise<string> {
  const processed = await processImage(uri, {
    maxDimensionPx: AVATAR_MEDIA_CONFIG.maxDimensionPx,
    jpegQuality: AVATAR_MEDIA_CONFIG.jpegQuality,
  });

  const response = await fetch(processed.uri);
  if (!response.ok) {
    throw new Error(strings.profile.avatar.uploadFailed);
  }

  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength > AVATAR_MEDIA_CONFIG.maxFileSizeBytes) {
    throw new Error(strings.profile.avatar.fileTooLarge);
  }

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_MEDIA_CONFIG.bucketName)
    .upload(filePath, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || strings.profile.avatar.uploadFailed);
  }

  const { data: publicUrlData } = supabase.storage
    .from(AVATAR_MEDIA_CONFIG.bucketName)
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

/**
 * Removes an avatar image from Supabase storage (best-effort; failures ignored).
 */
export async function deleteAvatarImage(url: string | null | undefined): Promise<void> {
  if (!url) return;

  try {
    const path = deriveStoragePathFromUrl(url, AVATAR_MEDIA_CONFIG.bucketName);
    if (path) {
      await supabase.storage
        .from(AVATAR_MEDIA_CONFIG.bucketName)
        .remove([path]);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}

/**
 * Uploads a group photo to Supabase storage in the group-media bucket:
 * 1. Resizes to at most 512 px on longest side, JPEG quality 0.8.
 * 2. Rejects files over 2 MB after processing.
 * 3. Uploads to `${userId}/${randomName}.jpg`.
 * 4. Returns the public URL.
 */
export async function uploadGroupPhoto(
  uri: string,
  userId: string
): Promise<string> {
  const processed = await processImage(uri, {
    maxDimensionPx: GROUP_MEDIA_CONFIG.maxDimensionPx,
    jpegQuality: GROUP_MEDIA_CONFIG.jpegQuality,
  });

  const response = await fetch(processed.uri);
  if (!response.ok) {
    throw new Error(strings.reviews.errors.uploadFailed);
  }

  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength > GROUP_MEDIA_CONFIG.maxFileSizeBytes) {
    throw new Error(strings.chat.errors.fileTooLarge);
  }

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(GROUP_MEDIA_CONFIG.bucketName)
    .upload(filePath, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || strings.reviews.errors.uploadFailed);
  }

  const { data: publicUrlData } = supabase.storage
    .from(GROUP_MEDIA_CONFIG.bucketName)
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

/**
 * Removes a group photo from Supabase storage (best-effort; failures ignored).
 */
export async function deleteGroupPhoto(url: string | null | undefined): Promise<void> {
  if (!url) return;

  try {
    const path = deriveStoragePathFromUrl(url, GROUP_MEDIA_CONFIG.bucketName);
    if (path) {
      await supabase.storage
        .from(GROUP_MEDIA_CONFIG.bucketName)
        .remove([path]);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}

export interface UploadProgressData {
  bytesSent: number;
  totalBytes: number;
  percent: number;
}

export type UploadProgressCallback = (data: UploadProgressData) => void;

/**
 * Streams a local file straight from disk to Supabase storage using a signed upload URL.
 * NEVER reads the file into JavaScript memory (no fetch.blob() or arrayBuffer()).
 * Supports progress reporting and a 120-second timeout.
 */
export async function uploadFileStraightFromDisk({
  bucketName,
  filePath,
  localUri,
  contentType,
  onProgress,
  timeoutMs = 120000,
}: {
  bucketName: string;
  filePath: string;
  localUri: string;
  contentType: string;
  onProgress?: UploadProgressCallback;
  timeoutMs?: number;
}): Promise<string> {
  // 1. Create signed upload URL
  const { data: signedData, error: signedError } = await supabase.storage
    .from(bucketName)
    .createSignedUploadUrl(filePath);

  if (signedError || !signedData?.signedUrl) {
    if (__DEV__) {
      console.warn('[uploadFileStraightFromDisk] createSignedUploadUrl error:', signedError);
    }
    const msg = signedError?.message || strings.posts.errors.uploadFailed;
    throw new Error(msg);
  }

  // 2. Set up native upload task with progress tracking
  const uploadTask = FileSystem.createUploadTask(
    signedData.signedUrl,
    localUri,
    {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        'Content-Type': contentType,
        ...(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
          ? { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY }
          : {}),
      },
    },
    (data) => {
      if (data.totalBytesExpectedToSend > 0) {
        const percent = Math.min(
          100,
          Math.max(
            0,
            Math.round((data.totalBytesSent / data.totalBytesExpectedToSend) * 100)
          )
        );
        onProgress?.({
          bytesSent: data.totalBytesSent,
          totalBytes: data.totalBytesExpectedToSend,
          percent,
        });
      }
    }
  );

  // 3. 120-second timeout
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      void uploadTask.cancelAsync();
      reject(new Error(strings.posts.errors.uploadTimeout));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([uploadTask.uploadAsync(), timeoutPromise]);
    if (timer) clearTimeout(timer);

    if (!result) {
      throw new Error(strings.posts.errors.uploadFailed);
    }

    if (result.status >= 200 && result.status < 300) {
      const { data: publicUrlData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);
      return publicUrlData.publicUrl;
    }

    if (__DEV__) {
      console.warn(
        `[uploadFileStraightFromDisk] HTTP status ${result.status}:`,
        result.body
      );
    }

    if (result.status === 413) {
      throw new Error(strings.posts.errors.uploadTooLarge);
    }
    if (result.status === 401 || result.status === 403) {
      throw new Error(strings.posts.errors.uploadUnauthorized);
    }
    if (result.status >= 500 && result.status < 600) {
      throw new Error(strings.posts.errors.uploadServerError);
    }

    throw new Error(strings.posts.errors.uploadFailed);
  } catch (err: unknown) {
    if (timer) clearTimeout(timer);
    if (__DEV__) {
      console.warn('[uploadFileStraightFromDisk] Upload failed:', err);
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.posts.errors.uploadFailed);
  }
}

/**
 * Uploads a post photo to Supabase storage in the post-media bucket.
 * Resizes longest side <= 1600 px at JPEG quality 0.7.
 * Streams the processed file directly from disk via signed upload URL.
 */
export async function uploadPostPhoto(
  uri: string,
  userId: string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  const processed = await processImage(uri, {
    maxDimensionPx: POST_MEDIA_CONFIG.photoMaxDimensionPx,
    jpegQuality: POST_MEDIA_CONFIG.photoJpegQuality,
  });

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}.jpg`;

  return await uploadFileStraightFromDisk({
    bucketName: POST_MEDIA_CONFIG.bucketName,
    filePath,
    localUri: processed.uri,
    contentType: 'image/jpeg',
    onProgress,
  });
}

/**
 * Uploads a post video to Supabase storage in the post-media bucket.
 * Streams directly from disk via signed URL without loading into JS memory.
 */
export async function uploadPostVideo(
  uri: string,
  userId: string,
  mimeType?: string,
  onProgress?: UploadProgressCallback,
  timeoutMs?: number
): Promise<string> {
  const isQuickTime =
    mimeType === 'video/quicktime' || uri.toLowerCase().endsWith('.mov');
  const ext = isQuickTime ? '.mov' : '.mp4';
  const contentType = isQuickTime ? 'video/quicktime' : 'video/mp4';

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}${ext}`;

  return await uploadFileStraightFromDisk({
    bucketName: POST_MEDIA_CONFIG.bucketName,
    filePath,
    localUri: uri,
    contentType,
    onProgress,
    timeoutMs,
  });
}

/**
 * Produces a video thumbnail with expo-video's generateThumbnailsAsync on the player,
 * then processes it to 720 px at quality 0.7, uploaded like a photo.
 */
export async function makeVideoThumbnail(
  videoUri: string,
  userId?: string,
  bucketName: string = POST_MEDIA_CONFIG.bucketName
): Promise<string> {
  const player = createVideoPlayer(videoUri);
  const maxDim =
    bucketName === STORY_MEDIA_CONFIG.bucketName
      ? STORY_MEDIA_CONFIG.thumbnailMaxDimensionPx
      : POST_MEDIA_CONFIG.thumbnailMaxDimensionPx;
  const quality =
    bucketName === STORY_MEDIA_CONFIG.bucketName
      ? STORY_MEDIA_CONFIG.thumbnailJpegQuality
      : POST_MEDIA_CONFIG.thumbnailJpegQuality;

  const thumbnails = await player.generateThumbnailsAsync([0], {
    maxWidth: maxDim,
    maxHeight: maxDim,
  });

  if (!thumbnails || thumbnails.length === 0) {
    throw new Error(strings.posts.errors.uploadFailed);
  }

  const thumb = thumbnails[0];
  const context = ImageManipulator.ImageManipulator.manipulate(thumb);
  const imageRef = await context.renderAsync();
  const saved = await imageRef.saveAsync({
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  if (userId) {
    if (bucketName === STORY_MEDIA_CONFIG.bucketName) {
      return await uploadStoryPhoto(saved.uri, userId);
    }
    return await uploadPostPhoto(saved.uri, userId);
  }
  return saved.uri;
}

/**
 * Removes post media files from Supabase storage (best-effort; failures ignored).
 */
export async function deletePostFiles(urls: string[]): Promise<void> {
  if (!urls || urls.length === 0) return;

  try {
    const paths = urls
      .map(url => deriveStoragePathFromUrl(url, POST_MEDIA_CONFIG.bucketName))
      .filter((path): path is string => Boolean(path));

    if (paths.length > 0) {
      await supabase.storage
        .from(POST_MEDIA_CONFIG.bucketName)
        .remove(paths);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}

/**
 * Uploads a story photo to Supabase storage in the story-media bucket.
 * Resizes longest side <= 1600 px at JPEG quality 0.7.
 * Streams the processed file directly from disk via signed upload URL.
 */
export async function uploadStoryPhoto(
  uri: string,
  userId: string,
  onProgress?: UploadProgressCallback
): Promise<string> {
  const processed = await processImage(uri, {
    maxDimensionPx: STORY_MEDIA_CONFIG.photoMaxDimensionPx,
    jpegQuality: STORY_MEDIA_CONFIG.photoJpegQuality,
  });

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}.jpg`;

  return await uploadFileStraightFromDisk({
    bucketName: STORY_MEDIA_CONFIG.bucketName,
    filePath,
    localUri: processed.uri,
    contentType: 'image/jpeg',
    onProgress,
  });
}

/**
 * Uploads a story video to Supabase storage in the story-media bucket.
 * Streams directly from disk via signed URL without loading into JS memory.
 */
export async function uploadStoryVideo(
  uri: string,
  userId: string,
  mimeType?: string,
  onProgress?: UploadProgressCallback,
  timeoutMs?: number
): Promise<string> {
  const isQuickTime =
    mimeType === 'video/quicktime' || uri.toLowerCase().endsWith('.mov');
  const ext = isQuickTime ? '.mov' : '.mp4';
  const contentType = isQuickTime ? 'video/quicktime' : 'video/mp4';

  const randomName = generateRandomFileName();
  const filePath = `${userId}/${randomName}${ext}`;

  return await uploadFileStraightFromDisk({
    bucketName: STORY_MEDIA_CONFIG.bucketName,
    filePath,
    localUri: uri,
    contentType,
    onProgress,
    timeoutMs,
  });
}

/**
 * Removes story media files from Supabase storage (best-effort; failures ignored).
 */
export async function deleteStoryFiles(urls: string[]): Promise<void> {
  if (!urls || urls.length === 0) return;

  try {
    const paths = urls
      .map(url => deriveStoragePathFromUrl(url, STORY_MEDIA_CONFIG.bucketName))
      .filter((path): path is string => Boolean(path));

    if (paths.length > 0) {
      await supabase.storage
        .from(STORY_MEDIA_CONFIG.bucketName)
        .remove(paths);
    }
  } catch {
    // Best-effort: ignore deletion errors
  }
}


