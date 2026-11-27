import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useOnlineStatus } from '@/features/map/hooks';
import { useMyRestriction } from '@/features/moderation';
import { useOpenProfile } from '@/features/social';
import { ReportSheet, ReportTarget } from '@/features/reports';
import { useTheme } from '@/theme';
import { useAddComment, useComments, useDeleteComment } from '../hooks';
import { PostCommentItem } from '../types';
import { CommentItem } from './comment-item';
import { CommentsSkeleton } from './comments-skeleton';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = Math.min(SCREEN_HEIGHT * 0.75, 650);

export interface CommentsSheetProps {
  visible: boolean;
  postId: string | null;
  commentCount?: number;
  onClose: () => void;
}

export const CommentsSheet = memo(function CommentsSheet({
  visible,
  postId,
  commentCount = 0,
  onClose,
}: CommentsSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();
  const isOnline = useOnlineStatus();
  const { isRestricted, checkRestrictedAction } = useMyRestriction();

  const [commentText, setCommentText] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [isReportSheetOpen, setIsReportSheetOpen] = useState(false);
  const slideAnim = useRef(new Animated.Value(SHEET_HEIGHT)).current;

  // Comments Query & Mutations
  const {
    data,
    isLoading,
    isError,
    error,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
    isRefetching,
  } = useComments(visible ? postId : null);

  const addCommentMutation = useAddComment(postId ?? '');
  const deleteCommentMutation = useDeleteComment(postId ?? '');

  // Flatten infinite query pages
  const comments = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap(page => page);
  }, [data?.pages]);

  const displayedCount = Math.max(commentCount, comments.length);

  // Slide In / Out animations
  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        damping: 25,
        stiffness: 250,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(SHEET_HEIGHT);
    }
  }, [visible, slideAnim]);

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    Animated.timing(slideAnim, {
      toValue: SHEET_HEIGHT,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  }, [slideAnim, onClose]);

  // Submit comment
  const handleSend = useCallback(async () => {
    if (checkRestrictedAction()) return;
    const trimmed = commentText.trim();
    if (!trimmed || addCommentMutation.isPending) return;

    try {
      await addCommentMutation.mutateAsync(trimmed);
      setCommentText('');
      Keyboard.dismiss();
    } catch {
      // Kept typed text on failure for user convenience
    }
  }, [checkRestrictedAction, commentText, addCommentMutation]);

  // Delete comment
  const handleDeleteComment = useCallback(
    (commentId: string) => {
      deleteCommentMutation.mutate(commentId);
    },
    [deleteCommentMutation]
  );

  const handleRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const openProfile = useOpenProfile();

  const handlePressAuthor = useCallback(
    (userId: string) => {
      onClose();
      openProfile(userId);
    },
    [onClose, openProfile]
  );

  const handleReportComment = useCallback((comment: PostCommentItem) => {
    setReportTarget({
      targetType: 'comment',
      targetId: comment.comment_id,
      authorId: comment.author_id,
      authorUsername: comment.author_username,
    });
    setIsReportSheetOpen(true);
  }, []);

  const renderComment = useCallback(
    ({ item }: { item: PostCommentItem }) => (
      <CommentItem
        comment={item}
        onDelete={handleDeleteComment}
        onReport={handleReportComment}
        onPressAuthor={handlePressAuthor}
      />
    ),
    [handleDeleteComment, handleReportComment, handlePressAuthor]
  );

  const keyExtractor = useCallback((item: PostCommentItem) => item.comment_id, []);

  // Empty list component
  const ListEmptyComponent = useMemo(() => {
    if (isLoading) {
      return <CommentsSkeleton />;
    }

    if (isError) {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xl }]}>
          <Ionicons
            name="alert-circle-outline"
            size={44}
            color={colors.danger}
            style={{ marginBottom: spacing.xs }}
          />
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {strings.common.error}
          </Text>
          <Text
            style={[
              styles.emptyMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginVertical: spacing.xs,
              },
            ]}
          >
            {error?.message || strings.engagement.genericError}
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleRefresh}
            accessibilityRole="button"
            accessibilityLabel={strings.common.retry}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                marginTop: spacing.xs,
              },
            ]}
          >
            <Text
              style={{
                color: colors.text,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              }}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={[styles.emptyContainer, { padding: spacing.xl }]}>
        <Ionicons
          name="chatbubbles-outline"
          size={48}
          color={colors.textMuted}
          style={{ marginBottom: spacing.xs }}
        />
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.engagement.noCommentsTitle}
        </Text>
        <Text
          style={[
            styles.emptyMessage,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
              marginTop: 4,
            },
          ]}
        >
          {strings.engagement.noCommentsMessage}
        </Text>
      </View>
    );
  }, [
    isLoading,
    isError,
    error,
    colors,
    radius,
    spacing,
    typography,
    handleRefresh,
  ]);

  // Footer loading spinner
  const ListFooterComponent = useMemo(() => {
    if (isFetchingNextPage) {
      return (
        <View style={[styles.footerSpinner, { paddingVertical: spacing.md }]}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      );
    }
    return undefined;
  }, [isFetchingNextPage, colors.primary, spacing.md]);

  return (
    <>
      <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.modalRoot}>
        {/* Backdrop */}
        <TouchableWithoutFeedback onPress={handleClose}>
          <Animated.View
            style={[
              styles.backdrop,
              { backgroundColor: colors.scrim },
            ]}
          />
        </TouchableWithoutFeedback>

        {/* Keyboard-avoiding sheet */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardAvoid}
        >
          <Animated.View
            style={[
              styles.sheetContainer,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Handle bar */}
            <View style={styles.handleWrapper}>
              <View
                style={[
                  styles.handleBar,
                  {
                    backgroundColor: colors.border,
                    borderRadius: radius.full,
                  },
                ]}
              />
            </View>

            {/* Header */}
            <View
              style={[
                styles.headerRow,
                {
                  borderBottomColor: colors.border,
                  paddingHorizontal: spacing.md,
                  paddingBottom: spacing.sm,
                },
              ]}
            >
              <View style={styles.titleWrapper}>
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
                  {strings.engagement.commentsTitle}
                </Text>
                {displayedCount > 0 && (
                  <View
                    style={[
                      styles.countBadge,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderRadius: radius.full,
                        marginLeft: spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.countBadgeText,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      {displayedCount}
                    </Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel={strings.common.close}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Offline Notice */}
            {!isOnline && (
              <View
                style={[
                  styles.offlineBanner,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  },
                ]}
              >
                <Ionicons
                  name="cloud-offline-outline"
                  size={14}
                  color={colors.textMuted}
                  style={{ marginRight: spacing.xs }}
                />
                <Text
                  style={{
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  }}
                >
                  {strings.engagement.offlineNotice}
                </Text>
              </View>
            )}

            {/* Comments List */}
            <View style={styles.listContainer}>
              <FlatList
                data={comments}
                keyExtractor={keyExtractor}
                renderItem={renderComment}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onEndReached={handleEndReached}
                onEndReachedThreshold={0.5}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefetching}
                    onRefresh={handleRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                }
                ListEmptyComponent={ListEmptyComponent}
                ListFooterComponent={ListFooterComponent}
                contentContainerStyle={{ paddingVertical: spacing.xs }}
              />
            </View>

            {/* Bottom Pinned Input Bar */}
            <View
              style={[
                styles.inputBar,
                {
                  borderTopColor: colors.border,
                  backgroundColor: colors.surface,
                  paddingHorizontal: spacing.md,
                  paddingTop: spacing.xs + 2,
                  paddingBottom: Math.max(insets.bottom, spacing.sm),
                },
              ]}
            >
              <View
                style={[
                  styles.inputWrapper,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <TextInput
                  value={commentText}
                  onChangeText={setCommentText}
                  placeholder={
                    user
                      ? strings.engagement.placeholder
                      : strings.engagement.notSignedInComment
                  }
                  placeholderTextColor={colors.textMuted}
                  editable={Boolean(user)}
                  maxLength={500}
                  multiline={true}
                  style={[
                    styles.textInput,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                />

                {/* Character count warning near limit (>400) */}
                {commentText.length > 400 && (
                  <Text
                    style={[
                      styles.charCount,
                      {
                        color:
                          commentText.length >= 500
                            ? colors.danger
                            : colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {500 - commentText.length}
                  </Text>
                )}

                {/* Send Button */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleSend}
                  disabled={
                    !commentText.trim() ||
                    addCommentMutation.isPending ||
                    !user
                  }
                  accessibilityRole="button"
                  accessibilityLabel={strings.engagement.send}
                  style={[
                    styles.sendButton,
                    {
                      opacity:
                        !isRestricted && commentText.trim() && !addCommentMutation.isPending && user
                          ? 1
                          : 0.4,
                    },
                  ]}
                >
                  {addCommentMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Ionicons
                      name="arrow-up-circle"
                      size={28}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>

    <ReportSheet
      visible={isReportSheetOpen}
      target={reportTarget}
      onClose={() => setIsReportSheetOpen(false)}
    />
    </>
  );
});

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  keyboardAvoid: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    height: SHEET_HEIGHT,
    overflow: 'hidden',
  },
  handleWrapper: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  handleBar: {
    width: 36,
    height: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    letterSpacing: 0.2,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    letterSpacing: 0.2,
  },
  closeButton: {
    padding: 4,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listContainer: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
  },
  emptyTitle: {
    textAlign: 'center',
  },
  emptyMessage: {
    maxWidth: 240,
  },
  retryButton: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  footerSpinner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 6 : 2,
    minHeight: 40,
  },
  textInput: {
    flex: 1,
    maxHeight: 90,
    paddingVertical: 4,
  },
  charCount: {
    marginRight: 6,
  },
  sendButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
  },
});
