import { Alert, Image as RNImage, Linking } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { PLACE_MEDIA_CONFIG, REVIEW_MEDIA_CONFIG, strings } from '@/config';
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
    exif: false,
    quality: 1,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  return result.assets[0].uri;
}

/**
 * Resizes the image so the longest side is at most 1600 px and re-encodes as JPEG at quality 0.7.
 * Converts iPhone HEIC photos and drops metadata such as GPS.
 */
export async function processImage(
  uri: string
): Promise<{ uri: string; width: number; height: number }> {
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
  const maxDim = REVIEW_MEDIA_CONFIG.maxDimensionPx;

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
      compress: REVIEW_MEDIA_CONFIG.jpegQuality,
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

