import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface PhotoViewerProps {
  visible: boolean;
  photos: string[];
  initialIndex?: number;
  onClose: () => void;
}

export const PhotoViewer = memo(function PhotoViewer({
  visible,
  photos,
  initialIndex = 0,
  onClose,
}: PhotoViewerProps) {
  const { colors, typography, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const flatListRef = useRef<FlatList<string>>(null);

  // Sync index when opened with a new initialIndex
  useEffect(() => {
    if (visible) {
      setCurrentIndex(initialIndex);
      // Small timeout to allow FlatList layout before scrolling to initial index
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToIndex({
          index: initialIndex,
          animated: false,
        });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [visible, initialIndex]);

  const onMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const nextIndex = Math.round(offsetX / width);
      if (nextIndex >= 0 && nextIndex < photos.length) {
        setCurrentIndex(nextIndex);
      }
    },
    [width, photos.length]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: string; index: number }) => {
      return (
        <View style={[styles.slide, { width, height }]}>
          <Image
            source={{ uri: item }}
            style={styles.fullImage}
            contentFit="contain"
            transition={200}
            accessibilityLabel={strings.reviews.reviewPhotoLabel.replace('{index}', String(index + 1))}
          />
        </View>
      );
    },
    [width, height]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<string> | null | undefined, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width]
  );

  const counterText = strings.reviews.photoViewerCounter
    .replace('{current}', String(Math.min(currentIndex + 1, photos.length)))
    .replace('{total}', String(photos.length));

  if (!visible || photos.length === 0) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar barStyle="light-content" />
      <View style={[styles.backdrop, { backgroundColor: colors.background }]}>
        {/* Header Bar */}
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 16) + (Platform.OS === 'android' ? spacing.sm : 0),
              paddingHorizontal: spacing.md,
              paddingBottom: spacing.sm,
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
            },
          ]}
        >
          {/* Close Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={strings.reviews.photoViewerClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[
              styles.closeButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="close" size={22} color={colors.text} />
          </TouchableOpacity>

          {/* Photo Counter */}
          <Text
            style={[
              styles.counterText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {counterText}
          </Text>

          {/* Spacer for symmetry */}
          <View style={{ width: 36 }} />
        </View>

        {/* Paged Photo Carousel */}
        <FlatList
          ref={flatListRef}
          data={photos}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, index) => `${item}-${index}`}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          onMomentumScrollEnd={onMomentumScrollEnd}
          onScrollToIndexFailed={info => {
            // Fallback for edge cases
            flatListRef.current?.scrollToOffset({
              offset: info.index * width,
              animated: false,
            });
          }}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
        />
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    zIndex: 10,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {
    textAlign: 'center',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
});
