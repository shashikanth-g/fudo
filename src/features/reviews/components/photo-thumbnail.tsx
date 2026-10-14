import React, { memo } from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface PhotoThumbnailProps {
  uri: string;
  size?: number;
  onPress?: () => void;
  onRemove?: () => void;
  isUploading?: boolean;
  hasError?: boolean;
  onRetry?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const PhotoThumbnail = memo(function PhotoThumbnail({
  uri,
  size = 76,
  onPress,
  onRemove,
  isUploading = false,
  hasError = false,
  onRetry,
  accessibilityLabel,
  style,
}: PhotoThumbnailProps) {
  const { colors, radius } = useTheme();

  return (
    <View style={[styles.wrapper, { width: size, height: size }, style]}>
      <TouchableOpacity
        activeOpacity={onPress ? 0.8 : 1}
        onPress={hasError && onRetry ? onRetry : onPress}
        disabled={!onPress && !(hasError && onRetry)}
        accessibilityRole="imagebutton"
        accessibilityLabel={accessibilityLabel || strings.reviews.reviewPhotoLabel.replace('{index}', '1')}
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceSubtle,
            borderColor: hasError ? colors.danger : colors.border,
          },
        ]}
      >
        <Image
          source={{ uri }}
          style={[styles.image, { borderRadius: radius.md }]}
          contentFit="cover"
          transition={200}
        />

        {/* Uploading Overlay */}
        {isUploading ? (
          <View
            style={[
              styles.overlay,
              {
                borderRadius: radius.md,
                backgroundColor: 'rgba(0,0,0,0.45)',
              },
            ]}
          >
            <ActivityIndicator size="small" color={colors.surface} />
          </View>
        ) : null}

        {/* Error / Retry Overlay */}
        {hasError ? (
          <View
            style={[
              styles.overlay,
              {
                borderRadius: radius.md,
                backgroundColor: 'rgba(214, 69, 69, 0.75)',
              },
            ]}
          >
            <Ionicons name="refresh" size={22} color={colors.surface} />
          </View>
        ) : null}
      </TouchableOpacity>

      {/* Remove Button */}
      {onRemove && !isUploading ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={strings.reviews.removePhoto}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.removeButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.full,
            },
          ]}
        >
          <Ionicons name="close" size={14} color={colors.text} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  container: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
});
