import React, { memo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { REVIEW_MEDIA_CONFIG, strings } from '@/config';
import { useTheme } from '@/theme';
import { PhotoThumbnail } from './photo-thumbnail';

export interface ReviewFormPhoto {
  id: string;
  uri: string;
  isRemote: boolean;
  status?: 'idle' | 'uploading' | 'failed' | 'uploaded';
  error?: string;
}

export interface PhotoPickerProps {
  photos: ReviewFormPhoto[];
  maxPhotos?: number;
  onAddFromLibrary: () => void;
  onAddFromCamera: () => void;
  onRemovePhoto: (id: string) => void;
  onRetryPhoto?: (id: string) => void;
  onPhotoPress?: (index: number) => void;
  disabled?: boolean;
}

export const PhotoPicker = memo(function PhotoPicker({
  photos,
  maxPhotos = REVIEW_MEDIA_CONFIG.maxPhotos,
  onAddFromLibrary,
  onAddFromCamera,
  onRemovePhoto,
  onRetryPhoto,
  onPhotoPress,
  disabled = false,
}: PhotoPickerProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const isFull = photos.length >= maxPhotos;
  const isButtonsDisabled = disabled || isFull;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
      ]}
    >
      {/* Header: Title and Counter */}
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.reviews.addPhotosTitle}
        </Text>
        <Text
          style={[
            styles.counter,
            {
              color: isFull ? colors.primary : colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
            },
          ]}
        >
          {photos.length}/{maxPhotos}
        </Text>
      </View>

      {/* Action Buttons: Library & Camera */}
      <View style={[styles.buttonsRow, { gap: spacing.sm, marginVertical: spacing.sm }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onAddFromLibrary}
          disabled={isButtonsDisabled}
          accessibilityRole="button"
          accessibilityLabel={strings.reviews.libraryButton}
          style={[
            styles.actionButton,
            {
              backgroundColor: isButtonsDisabled ? colors.surfaceSubtle : colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              opacity: isButtonsDisabled ? 0.5 : 1,
            },
          ]}
        >
          <Ionicons
            name="images-outline"
            size={18}
            color={isButtonsDisabled ? colors.textMuted : colors.primary}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.actionButtonText,
              {
                color: isButtonsDisabled ? colors.textMuted : colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.reviews.libraryButton}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onAddFromCamera}
          disabled={isButtonsDisabled}
          accessibilityRole="button"
          accessibilityLabel={strings.reviews.cameraButton}
          style={[
            styles.actionButton,
            {
              backgroundColor: isButtonsDisabled ? colors.surfaceSubtle : colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              opacity: isButtonsDisabled ? 0.5 : 1,
            },
          ]}
        >
          <Ionicons
            name="camera-outline"
            size={18}
            color={isButtonsDisabled ? colors.textMuted : colors.primary}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={[
              styles.actionButtonText,
              {
                color: isButtonsDisabled ? colors.textMuted : colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.reviews.cameraButton}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Thumbnails Row */}
      {photos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.thumbnailsList, { gap: spacing.sm, paddingTop: spacing.xs }]}
        >
          {photos.map((photo, index) => (
            <PhotoThumbnail
              key={photo.id}
              uri={photo.uri}
              size={72}
              isUploading={photo.status === 'uploading'}
              hasError={photo.status === 'failed'}
              onPress={() => onPhotoPress?.(index)}
              onRemove={() => onRemovePhoto(photo.id)}
              onRetry={() => onRetryPhoto?.(photo.id)}
              accessibilityLabel={strings.reviews.reviewPhotoLabel.replace('{index}', String(index + 1))}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {},
  counter: {},
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    flex: 1,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  actionButtonText: {},
  thumbnailsList: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
  },
});
