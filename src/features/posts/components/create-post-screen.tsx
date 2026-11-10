import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, StepIndicator, TextField } from '@/components';
import { POST_MEDIA_CONFIG, strings } from '@/config';
import { useSession } from '@/features/auth';
import { searchSuggestions } from '@/features/map/api';
import {
  deletePostFiles,
  makeVideoThumbnail,
  uploadPostPhoto,
  uploadPostVideo,
} from '@/lib/media';
import { useTheme } from '@/theme';
import { PostMediaType } from '@/types/database';
import { useCreatePost } from '../hooks';
import { MediaPicker, VideoAssetInfo } from './media-picker';
import { PlacePicker, SelectedPlace } from './place-picker';

type Step = 1 | 2 | 3;

export function CreatePostScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();

  const createPostMutation = useCreatePost();

  // Multi-step navigation state
  const [currentStep, setCurrentStep] = useState<Step>(1);

  // Step 1: Media State
  const [mediaType, setMediaType] = useState<PostMediaType>('photo');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [videoAsset, setVideoAsset] = useState<VideoAssetInfo | null>(null);

  // Step 2: Place State
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(null);

  // Step 3: Details State
  const [dishName, setDishName] = useState('');
  const [dishSuggestions, setDishSuggestions] = useState<string[]>([]);
  const [caption, setCaption] = useState('');

  // Posting & Upload Progress State
  const [isPosting, setIsPosting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);

  // Debounced dish suggestions search
  React.useEffect(() => {
    let isCancelled = false;
    const trimmed = dishName.trim();
    if (!trimmed || trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const results = await searchSuggestions(trimmed);
        if (!isCancelled) {
          const dishOnly = results
            .filter(r => r.kind === 'dish')
            .map(r => r.label);
          setDishSuggestions(dishOnly.slice(0, 5));
        }
      } catch {
        if (!isCancelled) {
          setDishSuggestions([]);
        }
      }
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [dishName]);

  const activeDishSuggestions = dishName.trim().length >= 2 ? dishSuggestions : [];

  const hasUnsavedChanges = useMemo(() => {
    return (
      photoUris.length > 0 ||
      videoAsset !== null ||
      selectedPlace !== null ||
      dishName.trim().length > 0 ||
      caption.trim().length > 0
    );
  }, [photoUris.length, videoAsset, selectedPlace, dishName, caption]);

  const handleSafeGoBack = useCallback(() => {
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as Step);
      return;
    }

    if (hasUnsavedChanges) {
      Alert.alert(
        strings.posts.discardDialog.title,
        strings.posts.discardDialog.message,
        [
          { text: strings.posts.discardDialog.keepEditing, style: 'cancel' },
          {
            text: strings.posts.discardDialog.discard,
            style: 'destructive',
            onPress: () => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)' as Href);
              }
            },
          },
        ]
      );
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)' as Href);
      }
    }
  }, [currentStep, hasUnsavedChanges, router]);

  const handleNextStep = useCallback(() => {
    if (currentStep === 1) {
      if (mediaType === 'photo' && photoUris.length === 0) {
        Alert.alert(strings.common.error, strings.posts.errors.missingMedia);
        return;
      }
      if (mediaType === 'video' && !videoAsset) {
        Alert.alert(strings.common.error, strings.posts.errors.missingMedia);
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!selectedPlace) {
        Alert.alert(strings.common.error, strings.posts.errors.missingPlace);
        return;
      }
      setCurrentStep(3);
    }
  }, [currentStep, mediaType, photoUris.length, videoAsset, selectedPlace]);

  // Submit flow
  const handleSubmitPost = async () => {
    if (!user) {
      Alert.alert(strings.common.error, strings.auth.errors.sessionExpired);
      return;
    }
    if (!selectedPlace) {
      Alert.alert(strings.common.error, strings.posts.errors.missingPlace);
      return;
    }

    setIsPosting(true);
    const uploadedMediaUrls: string[] = [];
    let uploadedThumbnailUrl: string | null = null;
    let currentStepName = 'starting';

    try {
      if (mediaType === 'photo') {
        const total = photoUris.length;
        for (let i = 0; i < total; i++) {
          currentStepName = `uploading_photo_${i + 1}_of_${total}`;
          setUploadProgressText(
            strings.posts.details.uploadingProgress
              .replace('{current}', String(i + 1))
              .replace('{total}', String(total))
          );
          const uploadedUrl = await uploadPostPhoto(
            photoUris[i],
            user.id,
            (progress) => {
              setUploadProgressText(
                `Uploading photo ${i + 1}/${total} (${progress.percent}%)...`
              );
            }
          );
          uploadedMediaUrls.push(uploadedUrl);
        }
      } else if (mediaType === 'video' && videoAsset) {
        currentStepName = 'uploading_thumbnail';
        setUploadProgressText('Processing video thumbnail...');
        uploadedThumbnailUrl = await makeVideoThumbnail(videoAsset.uri, user.id);

        currentStepName = 'uploading_video';
        setUploadProgressText('Uploading video (0%)...');
        const uploadedVideoUrl = await uploadPostVideo(
          videoAsset.uri,
          user.id,
          videoAsset.mimeType,
          (progress) => {
            setUploadProgressText(`Uploading video (${progress.percent}%)...`);
          }
        );
        uploadedMediaUrls.push(uploadedVideoUrl);
      }

      currentStepName = 'saving_post';
      setUploadProgressText(strings.posts.details.postingButton);

      const newPost = await createPostMutation.mutateAsync({
        placeId: selectedPlace.id,
        mediaType,
        mediaUrls: uploadedMediaUrls,
        thumbnailUrl: uploadedThumbnailUrl,
        caption: caption.trim() || null,
        dishName: dishName.trim() || null,
      });

      // Navigate to the created post
      router.replace(`/post/${newPost.id}` as Href);
    } catch (err: unknown) {
      if (__DEV__) {
        console.warn(`[CreatePost] Error during step "${currentStepName}":`, err);
      }

      // Clean up uploaded files best-effort on creation error
      const allUploaded = [...uploadedMediaUrls];
      if (uploadedThumbnailUrl) {
        allUploaded.push(uploadedThumbnailUrl);
      }
      if (allUploaded.length > 0) {
        void deletePostFiles(allUploaded);
      }

      const msg = err instanceof Error ? err.message : strings.posts.errors.generic;
      Alert.alert(
        strings.common.error,
        msg,
        [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.common.retry,
            onPress: () => {
              void handleSubmitPost();
            },
          },
        ]
      );
    } finally {
      setIsPosting(false);
      setUploadProgressText(null);
    }
  };

  const stepsLabels = [
    strings.posts.steps.media,
    strings.posts.steps.place,
    strings.posts.steps.details,
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Safe Area Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleSafeGoBack}
          disabled={isPosting}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.headerButton}
        >
          <Ionicons
            name={currentStep > 1 ? 'arrow-back' : 'close'}
            size={24}
            color={colors.text}
          />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
            },
          ]}
        >
          {strings.posts.createPost}
        </Text>

        <View style={styles.headerRightPlaceholder} />
      </View>

      {/* Step Indicator */}
      <View style={[styles.stepIndicatorContainer, { backgroundColor: colors.surface }]}>
        <StepIndicator steps={stepsLabels} currentStep={currentStep} />
      </View>

      {/* Main Form Content */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {currentStep === 1 && (
          <MediaPicker
            mediaType={mediaType}
            onMediaTypeChange={setMediaType}
            photoUris={photoUris}
            onPhotoUrisChange={setPhotoUris}
            videoAsset={videoAsset}
            onVideoAssetChange={setVideoAsset}
          />
        )}

        {currentStep === 2 && (
          <PlacePicker
            selectedPlace={selectedPlace}
            onSelectPlace={setSelectedPlace}
          />
        )}

        {currentStep === 3 && (
          <View style={styles.detailsStepContainer}>
            {/* Dish Name */}
            <TextField
              label={strings.posts.details.dishNameLabel}
              placeholder={strings.posts.details.dishNamePlaceholder}
              value={dishName}
              onChangeText={setDishName}
              maxLength={POST_MEDIA_CONFIG.dishNameMaxLength}
              editable={!isPosting}
            />

            {/* Dish Suggestions Chips */}
            {activeDishSuggestions.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.suggestionsRow, { gap: spacing.xs }]}
              >
                {activeDishSuggestions.map(dish => (
                  <TouchableOpacity
                    key={dish}
                    activeOpacity={0.7}
                    onPress={() => setDishName(dish)}
                    accessibilityRole="button"
                    accessibilityLabel={dish}
                    style={[
                      styles.suggestionChip,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.sm + 2,
                        paddingVertical: 5,
                      },
                    ]}
                  >
                    <Ionicons name="pricetag-outline" size={13} color={colors.primary} />
                    <Text
                      style={[
                        styles.suggestionChipText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                          marginLeft: 4,
                        },
                      ]}
                    >
                      {dish}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Caption */}
            <View style={{ marginTop: spacing.md }}>
              <TextField
                label={strings.posts.details.captionLabel}
                placeholder={strings.posts.details.captionPlaceholder}
                value={caption}
                onChangeText={setCaption}
                maxLength={POST_MEDIA_CONFIG.captionMaxLength}
                multiline
                numberOfLines={4}
                editable={!isPosting}
              />
              <Text
                style={[
                  styles.counterText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    textAlign: 'right',
                    marginTop: 4,
                  },
                ]}
              >
                {strings.posts.details.captionCounter.replace('{current}', String(caption.length))}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Footer Navigation Bar */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingTop: spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          },
        ]}
      >
        {isPosting && (
          <View style={styles.postingStatusRow}>
            <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: spacing.xs }} />
            <Text
              style={[
                styles.postingStatusText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {uploadProgressText || strings.posts.details.postingButton}
            </Text>
          </View>
        )}

        {currentStep < 3 ? (
          <Button
            title={strings.common.ok === 'OK' ? 'Next' : 'Next'}
            onPress={handleNextStep}
            variant="primary"
            style={{ width: '100%' }}
          />
        ) : (
          <Button
            title={isPosting ? strings.posts.details.postingButton : strings.posts.details.postButton}
            onPress={handleSubmitPost}
            loading={isPosting}
            disabled={isPosting}
            variant="primary"
            style={{ width: '100%' }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    padding: 6,
  },
  headerTitle: {
    textAlign: 'center',
    flex: 1,
  },
  headerRightPlaceholder: {
    width: 36,
  },
  stepIndicatorContainer: {
    paddingVertical: 12,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  detailsStepContainer: {
    width: '100%',
  },
  suggestionsRow: {
    paddingVertical: 6,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  suggestionChipText: {},
  counterText: {},
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  postingStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  postingStatusText: {},
});
