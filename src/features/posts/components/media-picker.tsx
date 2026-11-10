import React, { memo, useCallback } from 'react';
import {
  Alert,
  Dimensions,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { POST_MEDIA_CONFIG, strings } from '@/config';
import { useTheme } from '@/theme';
import { PostMediaType } from '@/types/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface VideoAssetInfo {
  uri: string;
  duration?: number | null;
  fileSize?: number;
  mimeType?: string;
}

export interface MediaPickerProps {
  mediaType: PostMediaType;
  onMediaTypeChange: (type: PostMediaType) => void;
  photoUris: string[];
  onPhotoUrisChange: (uris: string[]) => void;
  videoAsset: VideoAssetInfo | null;
  onVideoAssetChange: (asset: VideoAssetInfo | null) => void;
}

export const MediaPicker = memo(function MediaPicker({
  mediaType,
  onMediaTypeChange,
  photoUris,
  onPhotoUrisChange,
  videoAsset,
  onVideoAssetChange,
}: MediaPickerProps) {
  const { colors, radius, spacing, typography } = useTheme();

  // Video preview player
  const videoPlayer = useVideoPlayer(videoAsset?.uri ?? null, p => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  const requestLibraryPermission = useCallback(async (): Promise<boolean> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        strings.posts.permissions.photoPermissionTitle,
        strings.posts.permissions.photoPermissionMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.posts.permissions.openSettings,
            onPress: () => {
              void Linking.openSettings();
            },
          },
        ]
      );
      return false;
    }
    return true;
  }, []);

  const requestCameraPermission = useCallback(async (): Promise<boolean> => {
    const camPerm = await ImagePicker.requestCameraPermissionsAsync();
    if (!camPerm.granted) {
      Alert.alert(
        strings.posts.permissions.cameraPermissionTitle,
        strings.posts.permissions.cameraPermissionMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.posts.permissions.openSettings,
            onPress: () => {
              void Linking.openSettings();
            },
          },
        ]
      );
      return false;
    }

    return true;
  }, []);

  const processAndValidatePickedVideo = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      // 1. Duration check (> 30s)
      const isDurationTooLong =
        asset.duration !== undefined &&
        asset.duration !== null &&
        (asset.duration > 1000 ? asset.duration > 30500 : asset.duration > 30.5);

      if (isDurationTooLong) {
        Alert.alert(strings.common.error, strings.posts.media.videoTooLong);
        return false;
      }

      // 2. Read real file size via expo-file-system
      let realFileSize = asset.fileSize ?? 0;
      try {
        const fileInfo = await FileSystem.getInfoAsync(asset.uri);
        if (fileInfo.exists && typeof fileInfo.size === 'number') {
          realFileSize = fileInfo.size;
        }
      } catch (err) {
        if (__DEV__) {
          console.warn('[VideoPicker] Could not read file info:', err);
        }
      }

      const fileSizeMb = (realFileSize / (1024 * 1024)).toFixed(2);
      if (__DEV__) {
        console.log(
          `[VideoPicker] Picked video real size: ${fileSizeMb} MB (${realFileSize} bytes), duration: ${asset.duration ?? 'unknown'}s`
        );
      }

      // 3. Reject if STILL over 25 MB after compression
      if (realFileSize > POST_MEDIA_CONFIG.videoMaxFileSizeBytes) {
        Alert.alert(
          strings.common.error,
          strings.posts.media.videoTooLargeAfterCompression
        );
        return false;
      }

      onVideoAssetChange({
        uri: asset.uri,
        duration: asset.duration,
        fileSize: realFileSize,
        mimeType: asset.mimeType,
      });

      return true;
    },
    [onVideoAssetChange]
  );

  const handlePickFromLibrary = useCallback(async () => {
    try {
      const granted = await requestLibraryPermission();
      if (!granted) return;

      if (mediaType === 'photo') {
        const remaining = POST_MEDIA_CONFIG.maxPhotos - photoUris.length;
        if (remaining <= 0) {
          Alert.alert(strings.common.error, strings.posts.media.maxPhotosReached);
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 1,
          exif: false,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const newUris = result.assets.map(a => a.uri);
          const combined = [...photoUris, ...newUris].slice(0, POST_MEDIA_CONFIG.maxPhotos);
          onPhotoUrisChange(combined);
        }
      } else {
        // Video
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['videos'],
          allowsMultipleSelection: false,
          allowsEditing: false,
          videoMaxDuration: POST_MEDIA_CONFIG.videoMaxDurationSeconds,
          videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          await processAndValidatePickedVideo(result.assets[0]);
        }
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[MediaPicker] Error picking media from library:', err);
      }
      const msg = err instanceof Error ? err.message : strings.posts.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [
    mediaType,
    photoUris,
    onPhotoUrisChange,
    requestLibraryPermission,
    processAndValidatePickedVideo,
  ]);

  const handleCaptureFromCamera = useCallback(async () => {
    try {
      if (mediaType === 'photo') {
        const remaining = POST_MEDIA_CONFIG.maxPhotos - photoUris.length;
        if (remaining <= 0) {
          Alert.alert(strings.common.error, strings.posts.media.maxPhotosReached);
          return;
        }

        const granted = await requestCameraPermission();
        if (!granted) return;

        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 1,
          exif: false,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          onPhotoUrisChange([...photoUris, result.assets[0].uri]);
        }
      } else {
        // Video record
        const granted = await requestCameraPermission();
        if (!granted) return;

        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['videos'],
          allowsEditing: false,
          videoMaxDuration: POST_MEDIA_CONFIG.videoMaxDurationSeconds,
          videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
          videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          await processAndValidatePickedVideo(result.assets[0]);
        }
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[MediaPicker] Error capturing media from camera:', err);
      }
      const msg = err instanceof Error ? err.message : strings.posts.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [
    mediaType,
    photoUris,
    onPhotoUrisChange,
    requestCameraPermission,
    processAndValidatePickedVideo,
  ]);

  const handleRemovePhoto = (index: number) => {
    const updated = photoUris.filter((_, i) => i !== index);
    onPhotoUrisChange(updated);
  };

  const handleRemoveVideo = () => {
    onVideoAssetChange(null);
  };

  const handleTabChange = (type: PostMediaType) => {
    if (type === mediaType) return;
    // Don't mix photos and video: if switching, clear other media
    onMediaTypeChange(type);
  };

  return (
    <View style={styles.container}>
      {/* Media Type Toggle: Photos | Video */}
      <View
        style={[
          styles.typeSelector,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: 4,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleTabChange('photo')}
          accessibilityRole="button"
          accessibilityLabel="Photos"
          style={[
            styles.typeOption,
            { borderRadius: radius.sm },
            mediaType === 'photo' && { backgroundColor: colors.surface },
          ]}
        >
          <Ionicons
            name="images-outline"
            size={18}
            color={mediaType === 'photo' ? colors.primary : colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.typeText,
              {
                color: mediaType === 'photo' ? colors.text : colors.textMuted,
                fontFamily:
                  mediaType === 'photo'
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.posts.media.photos}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleTabChange('video')}
          accessibilityRole="button"
          accessibilityLabel="Video"
          style={[
            styles.typeOption,
            { borderRadius: radius.sm },
            mediaType === 'video' && { backgroundColor: colors.surface },
          ]}
        >
          <Ionicons
            name="videocam-outline"
            size={18}
            color={mediaType === 'video' ? colors.primary : colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.typeText,
              {
                color: mediaType === 'video' ? colors.text : colors.textMuted,
                fontFamily:
                  mediaType === 'video'
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.posts.media.video}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons: Library & Camera */}
      <View style={[styles.actionsRow, { gap: spacing.md, marginTop: spacing.md }]}>
        <Button
          title={strings.posts.media.library}
          onPress={handlePickFromLibrary}
          variant="secondary"
          leftIcon={<Ionicons name="folder-open-outline" size={18} color={colors.text} />}
          style={{ flex: 1 }}
        />
        <Button
          title={strings.posts.media.camera}
          onPress={handleCaptureFromCamera}
          variant="secondary"
          leftIcon={<Ionicons name="camera-outline" size={18} color={colors.text} />}
          style={{ flex: 1 }}
        />
      </View>

      {/* Media Previews */}
      {mediaType === 'photo' ? (
        <View style={{ marginTop: spacing.lg }}>
          <Text
            style={[
              styles.hintText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.sm,
              },
            ]}
          >
            {`${strings.posts.media.photosHint} (${photoUris.length}/${POST_MEDIA_CONFIG.maxPhotos})`}
          </Text>

          {photoUris.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.photoList, { gap: spacing.sm }]}
            >
              {photoUris.map((uri, index) => (
                <View
                  key={uri}
                  style={[
                    styles.photoThumbWrapper,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <Image source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleRemovePhoto(index)}
                    accessibilityRole="button"
                    accessibilityLabel={strings.posts.media.removePhoto}
                    style={[
                      styles.removeBadge,
                      {
                        backgroundColor: 'rgba(0, 0, 0, 0.7)',
                        borderRadius: radius.full,
                      },
                    ]}
                  >
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.emptyPreviewBox,
                {
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceSubtle,
                  padding: spacing.xl,
                },
              ]}
            >
              <Ionicons name="images-outline" size={40} color={colors.textMuted} />
              <Text
                style={[
                  styles.emptyPreviewText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: spacing.sm,
                  },
                ]}
              >
                {strings.posts.media.photosHint}
              </Text>
            </View>
          )}
        </View>
      ) : (
        /* Video View */
        <View style={{ marginTop: spacing.lg }}>
          <Text
            style={[
              styles.hintText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.sm,
              },
            ]}
          >
            {strings.posts.media.videoLimits}
          </Text>

          {videoAsset ? (
            <View
              style={[
                styles.videoPreviewContainer,
                {
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceSubtle,
                },
              ]}
            >
              {videoPlayer && (
                <VideoView
                  player={videoPlayer}
                  style={styles.videoPlayer}
                  contentFit="cover"
                  nativeControls={true}
                />
              )}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleRemoveVideo}
                accessibilityRole="button"
                accessibilityLabel={strings.posts.media.removeVideo}
                style={[
                  styles.removeVideoBadge,
                  {
                    backgroundColor: 'rgba(0, 0, 0, 0.75)',
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.emptyPreviewBox,
                {
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceSubtle,
                  padding: spacing.xl,
                },
              ]}
            >
              <Ionicons name="videocam-outline" size={40} color={colors.textMuted} />
              <Text
                style={[
                  styles.emptyPreviewText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: spacing.sm,
                  },
                ]}
              >
                {strings.posts.media.videoHint}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  typeSelector: {
    flexDirection: 'row',
    borderWidth: 1,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  typeText: {},
  actionsRow: {
    flexDirection: 'row',
  },
  hintText: {},
  photoList: {
    paddingVertical: 4,
  },
  photoThumbWrapper: {
    width: 90,
    height: 90,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPreviewBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 160,
  },
  emptyPreviewText: {
    textAlign: 'center',
  },
  videoPreviewContainer: {
    width: '100%',
    height: SCREEN_WIDTH * 0.75,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  removeVideoBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
