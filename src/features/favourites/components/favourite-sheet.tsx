import React, { memo, useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { FavouriteListType } from '../types';

export interface FavouriteSheetProps {
  visible: boolean;
  placeId: string | null;
  placeName?: string;
  currentListType?: FavouriteListType | null;
  onClose: () => void;
  onSelect: (listType: FavouriteListType) => void;
  onRemove: () => void;
}

export const FavouriteSheet = memo(function FavouriteSheet({
  visible,
  placeName,
  currentListType,
  onClose,
  onSelect,
  onRemove,
}: FavouriteSheetProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const slideAnim = useRef(new Animated.Value(350)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(350);
    }
  }, [visible, slideAnim]);

  const handleClose = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 350,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  }, [slideAnim, onClose]);

  const handleSelect = useCallback(
    (listType: FavouriteListType) => {
      Animated.timing(slideAnim, {
        toValue: 350,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        onSelect(listType);
        onClose();
      });
    },
    [slideAnim, onSelect, onClose]
  );

  const handleRemove = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 350,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onRemove();
      onClose();
    });
  }, [slideAnim, onRemove, onClose]);

  if (!visible) return null;

  const isWantToVisit = currentListType === 'want_to_visit';
  const isVisited = currentListType === 'visited';
  const isSaved = Boolean(currentListType);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View
            style={[
              styles.backdrop,
              { backgroundColor: colors.text, opacity: 0.4 },
            ]}
          />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              borderColor: colors.border,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Grab Handle */}
          <View style={styles.handleWrapper}>
            <View
              style={[
                styles.handle,
                {
                  backgroundColor: colors.border,
                  borderRadius: radius.full,
                },
              ]}
            />
          </View>

          {/* Title Header */}
          <View style={[styles.header, { paddingHorizontal: spacing.lg }]}>
            <Text
              numberOfLines={1}
              style={[
                styles.title,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.lg,
                },
              ]}
            >
              {placeName || strings.favourites.optionsTitle}
            </Text>
            {placeName ? (
              <Text
                style={[
                  styles.subtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  },
                ]}
              >
                {strings.favourites.optionsTitle}
              </Text>
            ) : null}
          </View>

          {/* Options List */}
          <View
            style={[
              styles.optionsContainer,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                gap: spacing.xs,
              },
            ]}
          >
            {/* Want to visit */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleSelect('want_to_visit')}
              accessibilityRole="button"
              accessibilityLabel={strings.favourites.wantToVisit}
              style={[
                styles.optionRow,
                {
                  backgroundColor: isWantToVisit
                    ? colors.surfaceSubtle
                    : 'transparent',
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              <View style={styles.optionLeft}>
                <Ionicons
                  name={isWantToVisit ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={isWantToVisit ? colors.primary : colors.text}
                  style={{ marginRight: spacing.md }}
                />
                <Text
                  style={[
                    styles.optionLabel,
                    {
                      color: isWantToVisit ? colors.primary : colors.text,
                      fontFamily: isWantToVisit
                        ? typography.fontFamily.bold
                        : typography.fontFamily.medium,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.favourites.wantToVisit}
                </Text>
              </View>

              {isWantToVisit ? (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={colors.primary}
                />
              ) : null}
            </TouchableOpacity>

            {/* Visited */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleSelect('visited')}
              accessibilityRole="button"
              accessibilityLabel={strings.favourites.visited}
              style={[
                styles.optionRow,
                {
                  backgroundColor: isVisited
                    ? colors.surfaceSubtle
                    : 'transparent',
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              <View style={styles.optionLeft}>
                <Ionicons
                  name={isVisited ? 'checkmark-circle' : 'checkmark-circle-outline'}
                  size={20}
                  color={isVisited ? colors.success : colors.text}
                  style={{ marginRight: spacing.md }}
                />
                <Text
                  style={[
                    styles.optionLabel,
                    {
                      color: isVisited ? colors.success : colors.text,
                      fontFamily: isVisited
                        ? typography.fontFamily.bold
                        : typography.fontFamily.medium,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.favourites.visited}
                </Text>
              </View>

              {isVisited ? (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={colors.success}
                />
              ) : null}
            </TouchableOpacity>

            {/* Remove from favourites (when saved) */}
            {isSaved ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleRemove}
                accessibilityRole="button"
                accessibilityLabel={strings.favourites.removeFromFavourites}
                style={[
                  styles.optionRow,
                  {
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginTop: spacing.xs,
                  },
                ]}
              >
                <View style={styles.optionLeft}>
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={colors.danger}
                    style={{ marginRight: spacing.md }}
                  />
                  <Text
                    style={[
                      styles.optionLabel,
                      {
                        color: colors.danger,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.base,
                      },
                    ]}
                  >
                    {strings.favourites.removeFromFavourites}
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    borderTopWidth: 1,
    paddingBottom: 34,
  },
  handleWrapper: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handle: {
    width: 38,
    height: 4,
  },
  header: {
    paddingBottom: 8,
  },
  title: {},
  subtitle: {},
  optionsContainer: {},
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionLabel: {},
});
