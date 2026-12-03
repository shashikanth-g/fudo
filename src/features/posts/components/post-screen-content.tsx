import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button, TextField } from '@/components';
import { POST_MEDIA_CONFIG, strings } from '@/config';
import { useSession } from '@/features/auth';
import {
  CommentsButton,
  CommentsSheet,
  usePostLikeState,
  useToggleLike,
  YumButton,
} from '@/features/engagement';
import { useOpenProfile } from '@/features/social/utils/open-profile';
import { SendInChatSheet, useSendInChat } from '@/features/chat';
import { useFeedViewTracker } from '@/features/ranking';
import { ReportSheet } from '@/features/reports';
import { ShareSheet, useShare } from '@/features/share';
import { useTheme } from '@/theme';
import { useDeletePost, usePost, useUpdatePost } from '../hooks';
import { PostMedia } from './post-media';

export function formatTimeAgo(dateString: string): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 0) return 'just now';
    const diffSecs = Math.floor(diffMs / 1000);
    if (diffSecs < 60) return 'just now';
    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `${diffMins} m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export interface PostScreenContentProps {
  id: string;
}

export const PostScreenContent = memo(function PostScreenContent({
  id,
}: PostScreenContentProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();
  const openProfile = useOpenProfile();

  const { data: post, isLoading, isError, error, refetch } = usePost(id);
  const deleteMutation = useDeletePost();
  const updateMutation = useUpdatePost(id);

  // Diagnostic branch calculation and DEV logging
  const currentBranch = useMemo<'loading' | 'error' | 'not found' | 'content'>(() => {
    if (isLoading) return 'loading';
    if (isError) return 'error';
    if (!post || post.status !== 'active') return 'not found';
    return 'content';
  }, [isLoading, isError, post]);

  useEffect(() => {
    if (__DEV__) {
      console.warn('[PostScreenContent query state]', {
        received_id: id,
        row_count: post ? 1 : 0,
        post_status: post?.status ?? null,
        error_code: (error as { code?: string } | null)?.code ?? null,
        error_message: error?.message ?? null,
        branch: currentBranch,
      });
    }
  }, [id, post, error, currentBranch]);

  // Playback & view tracking focus/app state
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
      };
    }, [])
  );

  const [appState, setAppState] = useState(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      setAppState(nextState);
    });
    return () => {
      sub.remove();
    };
  }, []);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editCaption, setEditCaption] = useState('');
  const [editDishName, setEditDishName] = useState('');

  const isMyPost = Boolean(user && post && post.user_id === user.id);

  // Likes & Comments State
  const { data: isLiked = false } = usePostLikeState(id);
  const toggleLikeMutation = useToggleLike();
  const [isCommentsSheetOpen, setIsCommentsSheetOpen] = useState(false);
  const [isReportSheetOpen, setIsReportSheetOpen] = useState(false);

  const handleOptionsPress = useCallback(() => {
    if (!post) return;
    const authorUsername = post.profiles?.username || 'user';
    Alert.alert(
      `@${authorUsername}`,
      undefined,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reports.reportPost,
          onPress: () => {
            setIsReportSheetOpen(true);
          },
        },
      ]
    );
  }, [post]);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const { sharePost } = useShare();
  const {
    isOpen: isSendInChatOpen,
    target: sendInChatTarget,
    openSendInChat,
    closeSendInChat,
  } = useSendInChat();

  const isPostViewAllowed =
    isScreenFocused &&
    appState === 'active' &&
    !isCommentsSheetOpen &&
    !isReportSheetOpen &&
    !isShareSheetOpen &&
    !isSendInChatOpen &&
    !isEditModalOpen;

  const trackedPostItem = useMemo(() => {
    if (!post || post.status !== 'active') return null;
    return {
      postId: post.id,
      authorId: post.user_id,
      mediaType: 'photo' as const,
    };
  }, [post]);

  useFeedViewTracker({
    activeItem: trackedPostItem,
    isActiveAllowed: isPostViewAllowed,
    isVideoPlaying: true,
    sessionKey: id,
  });

  const handleSharePost = useCallback(() => {
    if (!post) return;
    setIsShareSheetOpen(true);
  }, [post]);

  const handleSendInChatFromShare = useCallback(() => {
    if (!post) return;
    openSendInChat({
      kind: 'post',
      postId: post.id,
      placeId: post.place_id,
      preview: {
        title: post.dish_name || post.places?.name || 'Post',
        subtitle: post.dish_name ? post.places?.name : undefined,
        thumbnailUrl: post.media_urls?.[0],
      },
    });
  }, [post, openSendInChat]);

  const handleNativeShareFromShare = useCallback(() => {
    if (!post) return;
    void sharePost({
      id: post.id,
      dishName: post.dish_name,
      placeName: post.places?.name,
      placeId: post.place_id,
    });
  }, [post, sharePost]);

  const timeAgo = useMemo(() => {
    return post ? formatTimeAgo(post.created_at) : '';
  }, [post]);

  const handleOpenEdit = () => {
    if (!post) return;
    setEditCaption(post.caption ?? '');
    setEditDishName(post.dish_name ?? '');
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    try {
      await updateMutation.mutateAsync({
        caption: editCaption.trim() || null,
        dish_name: editDishName.trim() || null,
      });
      setIsEditModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.posts.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  };

  const handleDelete = () => {
    if (!post) return;
    Alert.alert(
      strings.posts.deleteConfirm.title,
      strings.posts.deleteConfirm.message,
      [
        { text: strings.posts.deleteConfirm.cancel, style: 'cancel' },
        {
          text: strings.posts.deleteConfirm.confirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(post);
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)' as Href);
              }
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : strings.posts.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  };

  const handleSafeBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as Href);
    }
  };

  const handlePlacePress = () => {
    if (post?.place_id) {
      router.push(`/place/${post.place_id}` as Href);
    }
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // 2. Error State
  if (isError) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingHorizontal: spacing.xl,
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleSafeBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.backNavButton, { marginTop: spacing.md }]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.errorContent}>
          <Ionicons
            name="alert-circle-outline"
            size={56}
            color={colors.danger}
            style={{ marginBottom: spacing.md }}
          />
          <Text
            style={[
              styles.errorTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
                textAlign: 'center',
              },
            ]}
          >
            {strings.common.error}
          </Text>
          <Text
            style={[
              styles.errorSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginTop: spacing.xs,
                marginBottom: spacing.lg,
              },
            ]}
          >
            {error?.message || strings.posts.errors.generic}
          </Text>

          <Button
            title={strings.common.retry}
            onPress={() => refetch()}
            variant="primary"
          />
        </View>
      </View>
    );
  }

  // 3. Not Found State (Real null result or inactive status)
  if (!post || post.status !== 'active') {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingHorizontal: spacing.xl,
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleSafeBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.backNavButton, { marginTop: spacing.md }]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.errorContent}>
          <Ionicons
            name="alert-circle-outline"
            size={56}
            color={colors.textMuted}
            style={{ marginBottom: spacing.md }}
          />
          <Text
            style={[
              styles.errorTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
                textAlign: 'center',
              },
            ]}
          >
            {strings.posts.notFoundTitle}
          </Text>
          <Text
            style={[
              styles.errorSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginTop: spacing.xs,
                marginBottom: spacing.lg,
              },
            ]}
          >
            {strings.posts.notFoundMessage}
          </Text>

          <Button
            title={strings.posts.backToExplore}
            onPress={handleSafeBack}
            variant="secondary"
          />
        </View>
      </View>
    );
  }

  const authorName = post.profiles?.display_name || post.profiles?.username || 'User';
  const authorHandle = post.profiles?.username ? `@${post.profiles.username}` : '';
  const placeName = post.places?.name || 'Place';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header bar */}
      <View
        style={[
          styles.topBar,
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
          onPress={handleSafeBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backNavButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.posts.postTitle}
        </Text>

        {isMyPost ? (
          <View style={styles.myPostActions}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleOpenEdit}
              accessibilityRole="button"
              accessibilityLabel={strings.posts.editPost}
              style={{ padding: spacing.xs }}
            >
              <Ionicons name="create-outline" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleDelete}
              accessibilityRole="button"
              accessibilityLabel={strings.posts.deletePost}
              style={{ padding: spacing.xs, marginLeft: spacing.xs }}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </TouchableOpacity>
          </View>
        ) : user ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleOptionsPress}
            accessibilityRole="button"
            accessibilityLabel="Post options"
            style={{ padding: spacing.xs }}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Media (Photo Carousel or Video) */}
        <PostMedia
          mediaType={post.media_type}
          mediaUrls={post.media_urls}
          thumbnailUrl={post.thumbnail_url}
          aspectRatio={1}
          paused={!isScreenFocused || isCommentsSheetOpen || isShareSheetOpen || isSendInChatOpen}
        />

        {/* Engagement Action Bar */}
        <View
          style={[
            styles.engagementBar,
            {
              borderBottomColor: colors.border,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm,
            },
          ]}
        >
          <YumButton
            postId={id}
            liked={isLiked}
            likeCount={post.like_count}
            onPress={() => toggleLikeMutation.mutate({ postId: id, liked: !isLiked })}
            layout="horizontal"
            textColor={colors.textMuted}
          />
          <CommentsButton
            commentCount={post.comment_count}
            onPress={() => setIsCommentsSheetOpen(true)}
            layout="horizontal"
            iconColor={colors.text}
            textColor={colors.textMuted}
            style={{ marginLeft: spacing.lg }}
          />
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSharePost}
            accessibilityRole="button"
            accessibilityLabel={strings.share.sharePost}
            style={[styles.shareActionButton, { marginLeft: spacing.lg }]}
          >
            <Ionicons
              name="share-outline"
              size={20}
              color={colors.text}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.shareActionText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.share.share}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Post Info Section */}
        <View style={[styles.infoSection, { padding: spacing.lg }]}>
          {/* Author Row */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => openProfile(post.user_id)}
            accessibilityRole="button"
            accessibilityLabel={`${authorName}, ${authorHandle}`}
            style={styles.authorRow}
          >
            <Avatar
              url={post.profiles?.avatar_url}
              name={authorName}
              size="md"
            />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <View style={styles.authorNameRow}>
                <Text
                  style={[
                    styles.authorName,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {authorName}
                </Text>
                {Boolean(post.profiles?.is_verified) && (
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={colors.primary}
                    style={{ marginLeft: 4 }}
                  />
                )}
              </View>
              <View style={styles.subAuthorRow}>
                {Boolean(authorHandle) && (
                  <Text
                    style={[
                      styles.authorHandle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {authorHandle}
                  </Text>
                )}
                {Boolean(timeAgo) && (
                  <Text
                    style={[
                      styles.timestampText,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginLeft: spacing.xs,
                      },
                    ]}
                  >
                    {`• ${timeAgo}`}
                  </Text>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Place Tag (Tap opens place profile) */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handlePlacePress}
            accessibilityRole="button"
            accessibilityLabel={`Visit ${placeName}`}
            style={[
              styles.placePill,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                marginTop: spacing.md,
              },
            ]}
          >
            <Ionicons name="location-outline" size={16} color={colors.primary} />
            <Text
              numberOfLines={1}
              style={[
                styles.placePillText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginLeft: spacing.xs,
                  flex: 1,
                },
              ]}
            >
              {placeName}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
          </TouchableOpacity>

          {/* Dish Name Tag */}
          {Boolean(post.dish_name) && (
            <View
              style={[
                styles.dishBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  marginTop: spacing.sm,
                  alignSelf: 'flex-start',
                },
              ]}
            >
              <Text
                style={[
                  styles.dishBadgeText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {post.dish_name}
              </Text>
            </View>
          )}

          {/* Caption */}
          {Boolean(post.caption) && (
            <Text
              style={[
                styles.captionText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.base,
                  lineHeight: typography.lineHeights.base,
                  marginTop: spacing.md,
                },
              ]}
            >
              {post.caption}
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Edit Modal (Caption and Dish Name Only) */}
      <Modal
        visible={isEditModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsEditModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                padding: spacing.lg,
                paddingBottom: Math.max(insets.bottom, spacing.lg),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                  },
                ]}
              >
                {strings.posts.edit.title}
              </Text>
              <TouchableOpacity
                onPress={() => setIsEditModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: spacing.md }}>
              <TextField
                label={strings.posts.details.dishNameLabel}
                placeholder={strings.posts.details.dishNamePlaceholder}
                value={editDishName}
                onChangeText={setEditDishName}
                maxLength={POST_MEDIA_CONFIG.dishNameMaxLength}
              />
            </View>

            <View style={{ marginTop: spacing.md }}>
              <TextField
                label={strings.posts.details.captionLabel}
                placeholder={strings.posts.details.captionPlaceholder}
                value={editCaption}
                onChangeText={setEditCaption}
                maxLength={POST_MEDIA_CONFIG.captionMaxLength}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={[styles.modalActions, { marginTop: spacing.lg, gap: spacing.sm }]}>
              <Button
                title={strings.posts.edit.save}
                onPress={handleSaveEdit}
                loading={updateMutation.isPending}
                variant="primary"
                style={{ flex: 1 }}
              />
              <Button
                title={strings.common.cancel}
                onPress={() => setIsEditModalOpen(false)}
                variant="outline"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Comments Bottom Sheet */}
      <CommentsSheet
        visible={isCommentsSheetOpen}
        postId={id}
        commentCount={post.comment_count}
        onClose={() => setIsCommentsSheetOpen(false)}
      />

      {/* Share Options Sheet */}
      <ShareSheet
        visible={isShareSheetOpen}
        onClose={() => setIsShareSheetOpen(false)}
        onSendInChat={handleSendInChatFromShare}
        onShare={handleNativeShareFromShare}
      />

      {/* Send in Chat Sheet */}
      <SendInChatSheet
        visible={isSendInChatOpen}
        target={sendInChatTarget}
        onClose={closeSendInChat}
      />

      {/* Report Sheet */}
      {post && (
        <ReportSheet
          visible={isReportSheetOpen}
          target={{
            targetType: 'post',
            targetId: post.id,
            authorId: post.user_id,
            authorUsername: post.profiles?.username,
          }}
          onClose={() => setIsReportSheetOpen(false)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  engagementBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  shareActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  shareActionText: {},
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backNavButton: {
    padding: 6,
  },
  headerTitle: {
    textAlign: 'center',
  },
  myPostActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoSection: {},
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorName: {},
  subAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  authorHandle: {},
  timestampText: {},
  placePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  placePillText: {},
  dishBadge: {},
  dishBadgeText: {},
  captionText: {},
  errorContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {},
  errorSubtitle: {},
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalSheet: {
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {},
  modalActions: {
    flexDirection: 'row',
  },
});
