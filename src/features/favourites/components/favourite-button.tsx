import React, { memo, useCallback } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import {
  useFavouriteMap,
  useRemoveFavourite,
  useSaveFavourite,
} from '../hooks';

export interface FavouriteButtonProps {
  placeId: string;
  placeName?: string;
  variant?: 'icon' | 'profile';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  size?: number;
}

export const FavouriteButton = memo(function FavouriteButton({
  placeId,
  placeName = '',
  variant = 'icon',
  onPress,
  style,
  size,
}: FavouriteButtonProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { data: favouriteMap } = useFavouriteMap();
  const saveMutation = useSaveFavourite();
  const removeMutation = useRemoveFavourite();

  const currentListType = favouriteMap?.[placeId];
  const isSaved = Boolean(currentListType);

  const iconSize = size ?? (variant === 'profile' ? 18 : 18);

  const handlePress = useCallback(() => {
    if (onPress) {
      onPress();
      return;
    }

    if (isSaved) {
      removeMutation.mutate(placeId);
    } else {
      saveMutation.mutate({ placeId, listType: 'want_to_visit' });
    }
  }, [onPress, isSaved, placeId, removeMutation, saveMutation]);

  const accessibilityLabel = isSaved
    ? strings.favourites.heartLabelSaved.replace(
        '{listType}',
        currentListType === 'visited'
          ? strings.favourites.visited
          : strings.favourites.wantToVisit
      )
    : strings.favourites.heartLabelSave.replace('{name}', placeName);

  if (variant === 'profile') {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: isSaved }}
        style={[
          styles.profileButton,
          {
            backgroundColor: colors.surface,
            borderColor: isSaved ? colors.danger : colors.border,
            borderRadius: radius.md,
            paddingVertical: spacing.md,
          },
          style,
        ]}
      >
        <Ionicons
          name={isSaved ? 'heart' : 'heart-outline'}
          size={iconSize}
          color={isSaved ? colors.danger : colors.text}
          style={{ marginRight: spacing.xs }}
        />
        <Text
          style={[
            styles.profileButtonText,
            {
              color: isSaved ? colors.danger : colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {isSaved ? strings.favourites.saved : strings.favourites.save}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSaved }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.iconButton,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.full,
        },
        style,
      ]}
    >
      <Ionicons
        name={isSaved ? 'heart' : 'heart-outline'}
        size={iconSize}
        color={isSaved ? colors.danger : colors.textMuted}
      />
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  profileButton: {
    flex: 1,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButtonText: {},
  iconButton: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
