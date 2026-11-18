import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { STORY_LABELS, STORY_MEDIA_CONFIG, strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { useMyOwnedPlaces } from '@/features/owner';
import { PlacePicker, SelectedPlace } from '@/features/posts/components/place-picker';
import {
  StoryLabelChip,
  useCreateOwnerStory,
  useCreateStory,
} from '@/features/stories';
import { StoryLabel } from '@/features/stories/types';
import {
  deleteStoryFiles,
  makeVideoThumbnail,
  uploadStoryPhoto,
  uploadStoryVideo,
} from '@/lib/media';
import { useTheme } from '@/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function StoryVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, p => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.previewMedia}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

export default memo(function CreateStoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ placeId?: string }>();
  const routePlaceId = params.placeId;

  const insets = useSafeAreaInsets();
  const { colors, typography, spacing, radius } = useTheme();
  const { user } = useSession();
  const userId = user?.id;

  const { data: profile } = useProfile();
  const isOwner = profile?.account_type === 'owner';
  const isVerifiedOwner = isOwner && profile?.is_verified === true;

  const { data: ownedPlaces = [] } = useMyOwnedPlaces();
  const approvedPlaces = useMemo(
    () => (ownedPlaces || []).filter(p => p.status === 'approved'),
    [ownedPlaces]
  );
  const hasApprovedPlaces = approvedPlaces.length > 0;

  const [mode, setMode] = useState<'photo' | 'video'>('photo');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [videoMimeType, setVideoMimeType] = useState<string | undefined>(undefined);
  const [caption, setCaption] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(null);
  const [isPlaceModalOpen, setIsPlaceModalOpen] = useState(false);

  // Owner public story options
  const [isPublic, setIsPublic] = useState<boolean>(Boolean(routePlaceId));
  const [chosenOwnerPlaceId, setChosenOwnerPlaceId] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<StoryLabel | null>('special');

  // Derive the active selected place ID: explicit tap > route param > preselect only approved place
  const selectedOwnerPlaceId = useMemo(() => {
    if (chosenOwnerPlaceId) return chosenOwnerPlaceId;
    if (routePlaceId) return routePlaceId;
    if (approvedPlaces.length === 1) return approvedPlaces[0].id;
    return null;
  }, [chosenOwnerPlaceId, routePlaceId, approvedPlaces]);

  // Uploading & progress state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState<string>('');

  const createStoryMutation = useCreateStory();
  const createOwnerStoryMutation = useCreateOwnerStory();

  // Navigation guard with discard confirmation
  const handleBack = useCallback(() => {
    if (
      mediaUri ||
      caption.trim().length > 0 ||
      selectedPlace ||
      (isPublic && selectedOwnerPlaceId)
    ) {
      Alert.alert(
        strings.stories.create.discardTitle,
        strings.stories.create.discardMessage,
        [
          { text: strings.stories.create.keepEditing, style: 'cancel' },
          {
            text: strings.stories.create.discardConfirm,
            style: 'destructive',
            onPress: () => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)/chat');
              }
            },
          },
        ]
      );
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/chat');
      }
    }
  }, [mediaUri, caption, selectedPlace, isPublic, selectedOwnerPlaceId, router]);

  // Permissions handling
  const requestLibraryPermission = useCallback(async (): Promise<boolean> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        strings.stories.errors.libraryPermissionTitle,
        strings.stories.errors.libraryPermissionMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.stories.errors.openSettings,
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
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        strings.stories.errors.cameraPermissionTitle,
        strings.stories.errors.cameraPermissionMessage,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.stories.errors.openSettings,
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

  // Validate picked video
  const validateVideoAsset = useCallback(
    async (asset: ImagePicker.ImagePickerAsset): Promise<boolean> => {
      // 1. Duration check (max 15 seconds)
      const durationSec =
        asset.duration !== undefined && asset.duration !== null
          ? asset.duration > 1000
            ? asset.duration / 1000
            : asset.duration
          : 0;

      if (durationSec > STORY_MEDIA_CONFIG.videoMaxDurationSeconds + 0.5) {
        Alert.alert(strings.common.error, strings.stories.errors.videoTooLong);
        return false;
      }

      // 2. Real file size check after compression
      let realSize = asset.fileSize ?? 0;
      try {
        const fileInfo = await FileSystem.getInfoAsync(asset.uri);
        if (fileInfo.exists && typeof fileInfo.size === 'number') {
          realSize = fileInfo.size;
        }
      } catch (err) {
        if (__DEV__) {
          console.warn('[CreateStory] File size check failed:', err);
        }
      }

      if (realSize > STORY_MEDIA_CONFIG.videoMaxFileSizeBytes) {
        Alert.alert(
          strings.common.error,
          strings.stories.errors.videoTooLargeAfterCompression
        );
        return false;
      }

      setVideoMimeType(asset.mimeType);
      return true;
    },
    []
  );

  // Pick from Library
  const handlePickLibrary = useCallback(async () => {
    const granted = await requestLibraryPermission();
    if (!granted) return;

    try {
      if (mode === 'photo') {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: false,
          quality: 1,
          exif: false,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          setMediaUri(result.assets[0].uri);
        }
      } else {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['videos'],
          allowsMultipleSelection: false,
          allowsEditing: false,
          videoMaxDuration: STORY_MEDIA_CONFIG.videoMaxDurationSeconds,
          videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const isValid = await validateVideoAsset(result.assets[0]);
          if (isValid) {
            setMediaUri(result.assets[0].uri);
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.stories.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [mode, requestLibraryPermission, validateVideoAsset]);

  // Capture from Camera
  const handlePickCamera = useCallback(async () => {
    const granted = await requestCameraPermission();
    if (!granted) return;

    try {
      if (mode === 'photo') {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 1,
          exif: false,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          setMediaUri(result.assets[0].uri);
        }
      } else {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['videos'],
          videoMaxDuration: STORY_MEDIA_CONFIG.videoMaxDurationSeconds,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const isValid = await validateVideoAsset(result.assets[0]);
          if (isValid) {
            setMediaUri(result.assets[0].uri);
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.stories.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [mode, requestCameraPermission, validateVideoAsset]);

  // Primary share action
  const handleShareStory = useCallback(async () => {
    if (!userId) {
      Alert.alert(strings.common.error, strings.stories.errors.notSignedIn);
      return;
    }

    if (!mediaUri) {
      Alert.alert(strings.common.error, strings.stories.errors.invalidMedia);
      return;
    }

    if (isPublic) {
      if (!selectedOwnerPlaceId) {
        Alert.alert(strings.common.error, strings.stories.errors.chooseOneOfYourPlaces);
        return;
      }
      if (!selectedLabel) {
        Alert.alert(strings.common.error, strings.stories.errors.chooseLabel);
        return;
      }
    }

    let uploadedMediaUrl: string | null = null;
    let uploadedThumbnailUrl: string | null = null;

    setIsUploading(true);

    try {
      if (mode === 'photo') {
        setUploadStatusText(
          strings.stories.create.uploadingPhoto.replace('{percent}', '0')
        );

        uploadedMediaUrl = await uploadStoryPhoto(
          mediaUri,
          userId,
          ({ percent }) => {
            setUploadStatusText(
              strings.stories.create.uploadingPhoto.replace('{percent}', String(percent))
            );
          }
        );
      } else {
        // Video upload
        setUploadStatusText(
          strings.stories.create.uploadingVideo.replace('{percent}', '0')
        );

        uploadedMediaUrl = await uploadStoryVideo(
          mediaUri,
          userId,
          videoMimeType,
          ({ percent }) => {
            setUploadStatusText(
              strings.stories.create.uploadingVideo.replace('{percent}', String(percent))
            );
          }
        );

        // Thumbnail upload
        setUploadStatusText(strings.stories.create.uploadingThumbnail);
        uploadedThumbnailUrl = await makeVideoThumbnail(
          mediaUri,
          userId,
          STORY_MEDIA_CONFIG.bucketName
        );
      }

      setUploadStatusText(strings.stories.create.sharing);

      // Create story on server
      if (isPublic && selectedOwnerPlaceId && selectedLabel) {
        await createOwnerStoryMutation.mutateAsync({
          mediaType: mode,
          mediaUrl: uploadedMediaUrl,
          thumbnailUrl: uploadedThumbnailUrl,
          caption: caption.trim() || null,
          placeId: selectedOwnerPlaceId,
          label: selectedLabel,
        });
      } else {
        await createStoryMutation.mutateAsync({
          mediaType: mode,
          mediaUrl: uploadedMediaUrl,
          thumbnailUrl: uploadedThumbnailUrl,
          caption: caption.trim() || null,
          placeId: selectedPlace?.id ?? null,
        });
      }

      setIsUploading(false);

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/chat');
      }
    } catch (err: unknown) {
      setIsUploading(false);
      setUploadStatusText('');

      // Best-effort cleanup of uploaded media if RPC failed
      const filesToDelete = [uploadedMediaUrl, uploadedThumbnailUrl].filter(
        (u): u is string => Boolean(u)
      );
      if (filesToDelete.length > 0) {
        void deleteStoryFiles(filesToDelete).catch(() => {});
      }

      const msg = err instanceof Error ? err.message : strings.stories.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [
    userId,
    mediaUri,
    isPublic,
    selectedOwnerPlaceId,
    selectedLabel,
    mode,
    videoMimeType,
    caption,
    selectedPlace,
    createOwnerStoryMutation,
    createStoryMutation,
    router,
  ]);

  const showCaptionCounter = caption.length > 120;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel={strings.common.cancel}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.stories.create.title}
        </Text>

        {mediaUri && !isUploading ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setMediaUri(null)}
            accessibilityRole="button"
            accessibilityLabel={strings.stories.create.changeMedia}
            style={styles.changeBtn}
          >
            <Text
              style={[
                styles.changeBtnText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.stories.create.changeMedia}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { padding: spacing.md },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Step 1: Mode selector and media picker (when no media chosen) */}
        {!mediaUri ? (
          <View style={styles.pickerSection}>
            {/* Segmented Mode Selector: Photo / Video */}
            <View
              style={[
                styles.segmentTrack,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                  marginBottom: spacing.lg,
                  padding: 3,
                },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setMode('photo')}
                style={[
                  styles.segmentTab,
                  {
                    backgroundColor: mode === 'photo' ? colors.surface : 'transparent',
                    borderRadius: radius.full,
                    paddingVertical: spacing.xs + 3,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: mode === 'photo' ? colors.text : colors.textMuted,
                      fontFamily:
                        mode === 'photo'
                          ? typography.fontFamily.semiBold
                          : typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.stories.create.photoTab}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setMode('video')}
                style={[
                  styles.segmentTab,
                  {
                    backgroundColor: mode === 'video' ? colors.surface : 'transparent',
                    borderRadius: radius.full,
                    paddingVertical: spacing.xs + 3,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: mode === 'video' ? colors.text : colors.textMuted,
                      fontFamily:
                        mode === 'video'
                          ? typography.fontFamily.semiBold
                          : typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.stories.create.videoTab}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Action Buttons: Library / Camera */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handlePickLibrary}
              accessibilityRole="button"
              accessibilityLabel={strings.stories.create.libraryButton}
              style={[
                styles.pickCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.xl,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <Ionicons
                name={mode === 'photo' ? 'images-outline' : 'videocam-outline'}
                size={40}
                color={colors.primary}
                style={{ marginBottom: spacing.sm }}
              />
              <Text
                style={[
                  styles.pickCardTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.stories.create.libraryButton}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handlePickCamera}
              accessibilityRole="button"
              accessibilityLabel={strings.stories.create.cameraButton}
              style={[
                styles.pickCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.xl,
                },
              ]}
            >
              <Ionicons
                name="camera-outline"
                size={40}
                color={colors.primary}
                style={{ marginBottom: spacing.sm }}
              />
              <Text
                style={[
                  styles.pickCardTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.stories.create.cameraButton}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Step 2: Media preview & post editing */
          <View style={styles.previewSection}>
            {/* Preview Box */}
            <View
              style={[
                styles.previewContainer,
                {
                  backgroundColor: '#000000',
                  borderRadius: radius.lg,
                  overflow: 'hidden',
                  marginBottom: spacing.md,
                },
              ]}
            >
              {mode === 'photo' ? (
                <Image
                  source={{ uri: mediaUri }}
                  style={styles.previewMedia}
                  contentFit="contain"
                />
              ) : (
                <StoryVideoPreview uri={mediaUri} />
              )}
            </View>

            {/* Caption Input */}
            <View
              style={[
                styles.captionBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm + 4,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder={strings.stories.create.captionPlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={STORY_MEDIA_CONFIG.captionMaxLength}
                multiline
                editable={!isUploading}
                style={[
                  styles.captionInput,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              />

              {showCaptionCounter && (
                <Text
                  style={[
                    styles.counterText,
                    {
                      color:
                        caption.length >= STORY_MEDIA_CONFIG.captionMaxLength
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      textAlign: 'right',
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {caption.length} / {STORY_MEDIA_CONFIG.captionMaxLength}
                </Text>
              )}
            </View>

            {/* Owner Section: Share publicly for your place */}
            {isOwner && !isVerifiedOwner && (
              <View style={[styles.notVerifiedBox, { marginBottom: spacing.md }]}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.textMuted}
                  style={{ marginRight: spacing.xs }}
                />
                <Text
                  style={[
                    styles.notVerifiedText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      flex: 1,
                    },
                  ]}
                >
                  {strings.stories.owner.notVerifiedNote}
                </Text>
              </View>
            )}

            {isVerifiedOwner && hasApprovedPlaces && (
              <View
                style={[
                  styles.ownerCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                {/* Switch row */}
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, marginRight: spacing.sm }}>
                    <Text
                      style={[
                        styles.ownerCardTitle,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.stories.owner.sharePubliclyToggle}
                    </Text>
                    <Text
                      style={[
                        styles.ownerCardHelper,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs,
                          marginTop: 2,
                        },
                      ]}
                    >
                      {isPublic
                        ? strings.stories.owner.sharePubliclyHelper
                        : strings.stories.owner.followersOnlyHelper}
                    </Text>
                  </View>
                  <Switch
                    value={isPublic}
                    onValueChange={setIsPublic}
                    disabled={isUploading}
                    trackColor={{ true: colors.primary, false: colors.border }}
                    thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
                  />
                </View>

                {/* Expanded Owner Options when switch is ON */}
                {isPublic && (
                  <View style={{ marginTop: spacing.md }}>
                    {/* Required Place Selector */}
                    <Text
                      style={[
                        styles.selectorLabel,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                          marginBottom: spacing.xs,
                        },
                      ]}
                    >
                      {strings.stories.owner.selectPlacePrompt}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: spacing.xs, paddingBottom: spacing.xs }}
                    >
                      {approvedPlaces.map(p => {
                        const isSelected = selectedOwnerPlaceId === p.id;
                        return (
                          <TouchableOpacity
                            key={p.id}
                            activeOpacity={0.7}
                            onPress={() => setChosenOwnerPlaceId(p.id)}
                            disabled={isUploading}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={p.name}
                            style={[
                              styles.placeOption,
                              {
                                backgroundColor: isSelected ? colors.primaryMuted : colors.surfaceSubtle,
                                borderColor: isSelected ? colors.primary : colors.border,
                                borderRadius: radius.md,
                                borderWidth: isSelected ? 1.5 : 1,
                                paddingHorizontal: spacing.sm,
                                paddingVertical: spacing.xs + 2,
                              },
                            ]}
                          >
                            {p.cover_url ? (
                              <Image
                                source={{ uri: p.cover_url }}
                                style={[styles.placeOptionCover, { borderRadius: radius.sm / 2 }]}
                                contentFit="cover"
                              />
                            ) : (
                              <View
                                style={[
                                  styles.placeOptionCover,
                                  {
                                    backgroundColor: colors.border,
                                    borderRadius: radius.sm / 2,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  },
                                ]}
                              >
                                <Ionicons name="restaurant-outline" size={14} color={colors.textMuted} />
                              </View>
                            )}
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.placeOptionText,
                                {
                                  color: isSelected ? colors.primary : colors.text,
                                  fontFamily: isSelected
                                    ? typography.fontFamily.semiBold
                                    : typography.fontFamily.medium,
                                  fontSize: typography.sizes.xs,
                                  maxWidth: 140,
                                },
                              ]}
                            >
                              {p.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Required Label Chips */}
                    <Text
                      style={[
                        styles.selectorLabel,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                          marginTop: spacing.sm,
                          marginBottom: spacing.xs,
                        },
                      ]}
                    >
                      {strings.stories.owner.selectLabelPrompt}
                    </Text>
                    <View style={styles.labelsRow}>
                      {STORY_LABELS.map(lbl => {
                        const isSelected = selectedLabel === lbl;
                        return (
                          <TouchableOpacity
                            key={lbl}
                            activeOpacity={0.7}
                            onPress={() => setSelectedLabel(lbl)}
                            disabled={isUploading}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={strings.stories.owner.labels[lbl]}
                            style={{
                              opacity: isSelected ? 1 : 0.6,
                              transform: [{ scale: isSelected ? 1.02 : 1 }],
                            }}
                          >
                            <StoryLabelChip label={lbl} size="md" />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Place Tagging (only for regular user stories when switch is OFF) */}
            {!isPublic && (
              selectedPlace ? (
                <View
                  style={[
                    styles.placeChipRow,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs + 2,
                      marginBottom: spacing.lg,
                    },
                  ]}
                >
                  <Ionicons
                    name="location-sharp"
                    size={16}
                    color={colors.primary}
                    style={{ marginRight: spacing.xs }}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.placeChipText,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.sm,
                        flex: 1,
                      },
                    ]}
                  >
                    {selectedPlace.name}
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setSelectedPlace(null)}
                    disabled={isUploading}
                    accessibilityRole="button"
                    accessibilityLabel={strings.stories.create.removePlace}
                    style={styles.removePlaceBtn}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setIsPlaceModalOpen(true)}
                  disabled={isUploading}
                  accessibilityRole="button"
                  accessibilityLabel={strings.stories.create.tagPlace}
                  style={[
                    styles.tagPlaceRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm + 4,
                      marginBottom: spacing.lg,
                    },
                  ]}
                >
                  <Ionicons
                    name="location-outline"
                    size={20}
                    color={colors.primary}
                    style={{ marginRight: spacing.sm }}
                  />
                  <Text
                    style={[
                      styles.tagPlaceText,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.sm,
                        flex: 1,
                      },
                    ]}
                  >
                    {strings.stories.create.tagPlace}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )
            )}

            {/* Primary Share Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleShareStory}
              disabled={isUploading}
              accessibilityRole="button"
              accessibilityLabel={
                isPublic
                  ? strings.stories.owner.sharePubliclyButton
                  : strings.stories.create.shareAction
              }
              style={[
                styles.shareButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.md,
                  opacity: isUploading ? 0.8 : 1,
                  marginTop: isPublic ? spacing.sm : 0,
                },
              ]}
            >
              {isUploading ? (
                <View style={styles.uploadingRow}>
                  <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                  <Text
                    style={[
                      styles.shareBtnText,
                      {
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.base,
                      },
                    ]}
                  >
                    {uploadStatusText || strings.stories.create.sharing}
                  </Text>
                </View>
              ) : (
                <Text
                  style={[
                    styles.shareBtnText,
                    {
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {isPublic
                    ? strings.stories.owner.sharePubliclyButton
                    : strings.stories.create.shareAction}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Place Picker Modal */}
      <Modal
        visible={isPlaceModalOpen}
        animationType="slide"
        onRequestClose={() => setIsPlaceModalOpen(false)}
      >
        <View style={[styles.placeModalScreen, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.placeModalHeader,
              {
                paddingTop: Math.max(insets.top, 12),
                paddingHorizontal: spacing.md,
                paddingBottom: spacing.sm,
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setIsPlaceModalOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={strings.common.close}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>

            <Text
              style={[
                styles.headerTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.stories.create.tagPlace}
            </Text>

            <View style={{ width: 44 }} />
          </View>

          <View style={{ flex: 1, padding: spacing.md }}>
            <PlacePicker
              selectedPlace={selectedPlace}
              onSelectPlace={place => {
                setSelectedPlace(place);
                setIsPlaceModalOpen(false);
              }}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    textAlign: 'center',
  },
  closeBtn: {
    width: 44,
    height: 40,
    justifyContent: 'center',
  },
  changeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  changeBtnText: {},
  scrollContent: {},
  pickerSection: {
    flex: 1,
    paddingTop: 16,
  },
  segmentTrack: {
    flexDirection: 'row',
  },
  segmentTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {},
  pickCard: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pickCardTitle: {},
  previewSection: {
    flex: 1,
  },
  previewContainer: {
    width: '100%',
    height: SCREEN_WIDTH * 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewMedia: {
    width: '100%',
    height: '100%',
  },
  captionBox: {
    borderWidth: 1,
  },
  captionInput: {
    minHeight: 50,
    textAlignVertical: 'top',
  },
  counterText: {},
  tagPlaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  tagPlaceText: {},
  placeChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  placeChipText: {},
  removePlaceBtn: {
    padding: 2,
    marginLeft: 6,
  },
  shareButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: {
    color: '#FFFFFF',
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeModalScreen: {
    flex: 1,
  },
  placeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notVerifiedBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notVerifiedText: {},
  ownerCard: {
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ownerCardTitle: {},
  ownerCardHelper: {},
  selectorLabel: {},
  placeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  placeOptionCover: {
    width: 22,
    height: 22,
  },
  placeOptionText: {},
  labelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
