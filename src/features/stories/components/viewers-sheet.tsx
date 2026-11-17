import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { strings } from '@/config';
import { formatTimeAgo } from '@/features/engagement/utils/format-time-ago';
import { useTheme } from '@/theme';
import { useStoryViewers } from '../hooks';
import { StoryViewerItem } from '../types';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface ViewersSheetProps {
  visible: boolean;
  storyId?: string | null;
  totalViews?: number | null;
  onClose: () => void;
}

export const ViewersSheet = memo(function ViewersSheet({
  visible,
  storyId,
  totalViews = 0,
  onClose,
}: ViewersSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing, radius } = useTheme();

  const [reduceMotion, setReduceMotion] = useState(false);
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => {
      sub.remove();
    };
  }, []);

  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useStoryViewers(visible ? storyId : null);

  const viewers: StoryViewerItem[] = React.useMemo(() => {
    return data?.pages.flatMap(page => page) ?? [];
  }, [data]);

  // Handle open / close animations
  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      } else {
        slideAnim.setValue(SCREEN_HEIGHT * 0.7);
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 0,
          speed: 16,
        }).start();
      }
    }
  }, [visible, reduceMotion, fadeAnim, slideAnim]);

  const handleClose = useCallback(() => {
    if (reduceMotion) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }).start(() => onClose());
    } else {
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT * 0.7,
        duration: 200,
        useNativeDriver: true,
      }).start(() => onClose());
    }
  }, [reduceMotion, fadeAnim, slideAnim, onClose]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: StoryViewerItem }) => {
      const timeAgo = formatTimeAgo(item.viewed_at);
      return (
        <View style={[styles.viewerRow, { paddingVertical: spacing.sm }]}>
          <Avatar
            url={item.avatar_url}
            name={item.display_name || item.username || 'User'}
            size={40}
          />

          <View style={[styles.viewerInfo, { marginLeft: spacing.sm }]}>
            <View style={styles.nameRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.viewerName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {item.display_name || item.username || 'User'}
              </Text>
              {item.is_verified && (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.primary}
                  style={{ marginLeft: 3 }}
                />
              )}
            </View>

            {Boolean(item.username) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.viewerHandle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                @{item.username}
              </Text>
            )}
          </View>

          {Boolean(timeAgo) && (
            <Text
              style={[
                styles.viewerTime,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginLeft: spacing.xs,
                },
              ]}
            >
              {timeAgo}
            </Text>
          )}
        </View>
      );
    },
    [colors, typography, spacing]
  );

  const keyExtractor = useCallback(
    (item: StoryViewerItem) => `viewer-${item.user_id}-${item.viewed_at}`,
    []
  );

  const title =
    typeof totalViews === 'number' && totalViews > 0
      ? strings.stories.viewer.viewsCount.replace('{count}', String(totalViews))
      : strings.stories.viewer.viewersTitle;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={styles.backdropPressable} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: Math.max(insets.bottom, 16),
              opacity: reduceMotion ? fadeAnim : 1,
              transform: reduceMotion ? [] : [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.border,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
              },
            ]}
          >
            <View style={styles.handleBar}>
              <View
                style={[
                  styles.handleIndicator,
                  {
                    backgroundColor: colors.border,
                    borderRadius: radius.full,
                  },
                ]}
              />
            </View>

            <View style={styles.headerContentRow}>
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
                {title}
              </Text>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel={strings.common.close}
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="close" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Viewers List */}
          {isLoading && viewers.length === 0 ? (
            <View style={styles.centered}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <FlatList
              data={viewers}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.4}
              contentContainerStyle={[
                styles.listContent,
                { paddingHorizontal: spacing.md },
              ]}
              ListEmptyComponent={
                <View style={styles.centered}>
                  <Text
                    style={[
                      styles.emptyText,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {strings.stories.viewer.noViewers}
                  </Text>
                </View>
              }
              ListFooterComponent={
                isFetchingNextPage ? (
                  <View style={{ paddingVertical: spacing.md }}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                ) : undefined
              }
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  backdropPressable: {
    flex: 1,
  },
  sheetContainer: {
    maxHeight: SCREEN_HEIGHT * 0.65,
    minHeight: SCREEN_HEIGHT * 0.35,
    overflow: 'hidden',
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  handleBar: {
    alignItems: 'center',
    marginBottom: 8,
  },
  handleIndicator: {
    width: 36,
    height: 4,
  },
  headerContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {},
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingVertical: 8,
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewerName: {},
  viewerHandle: {},
  viewerTime: {},
  centered: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
});
