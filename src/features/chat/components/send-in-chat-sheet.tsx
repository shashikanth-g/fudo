import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTrackPlaceEvent } from '@/features/insights';
import { useShare } from '@/features/share';
import { dedupeById } from '@/lib/dedupe';
import { useTheme } from '@/theme';
import { mapShareRecipientError } from '../api';
import {
  SendInChatTarget,
  useShareDestinations,
  useShareToDestinations,
} from '../hooks';
import { ShareDestinationItem, ShareDestinationResult } from '../types';
import { ShareTargetRow } from './share-target-row';

export interface SendInChatSheetProps {
  visible: boolean;
  target: SendInChatTarget | null;
  onClose: () => void;
}

function getDestinationKey(item: ShareDestinationItem): string {
  return item.dest_kind === 'person'
    ? `person:${item.user_id}`
    : `group:${item.conversation_id}`;
}

function getResultKey(res: ShareDestinationResult): string {
  return res.dest_user_id
    ? `person:${res.dest_user_id}`
    : `group:${res.dest_conversation_id}`;
}

export const SendInChatSheet = memo(function SendInChatSheet({
  visible,
  target,
  onClose,
}: SendInChatSheetProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { track } = useTrackPlaceEvent();
  const { trackPostShareCompleted } = useShare();

  const [searchQuery, setSearchQuery] = useState('');
  const [optionalBody, setOptionalBody] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<string, ShareDestinationItem>>({});
  const [sentKeys, setSentKeys] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, string>>({});

  const slideAnim = useRef(new Animated.Value(500)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Infinite query for share destinations (both people and groups)
  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useShareDestinations(searchQuery);

  const shareMutation = useShareToDestinations();

  // Reset state when opened with a new target
  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      setOptionalBody('');
      setSelectedMap({});
      setSentKeys({});
      setErrorMap({});

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 500,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, slideAnim]);

  const destinations: ShareDestinationItem[] = useMemo(() => {
    const raw = data?.pages.flatMap(page => page) ?? [];
    return dedupeById(raw, getDestinationKey, 'SendInChatSheet');
  }, [data]);

  const selectedCount = Object.keys(selectedMap).length;

  const handleToggleSelect = useCallback((item: ShareDestinationItem) => {
    const key = getDestinationKey(item);
    setSelectedMap(prev => {
      if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      if (Object.keys(prev).length >= 5) {
        Alert.alert(strings.common.error, strings.chat.maxChatsNotice);
        return prev;
      }
      return {
        ...prev,
        [key]: item,
      };
    });
  }, []);

  const handleSend = useCallback(async () => {
    const selectedList = Object.values(selectedMap);
    if (!target || selectedList.length === 0 || shareMutation.isPending) return;

    const userIds: string[] = [];
    const conversationIds: string[] = [];
    for (const item of selectedList) {
      if (item.dest_kind === 'person' && item.user_id) {
        userIds.push(item.user_id);
      } else if (item.dest_kind === 'group' && item.conversation_id) {
        conversationIds.push(item.conversation_id);
      }
    }

    try {
      const results = await shareMutation.mutateAsync({
        userIds,
        conversationIds,
        kind: target.kind,
        postId: target.postId,
        placeId: target.placeId,
        body: optionalBody.trim() ? optionalBody.trim() : null,
      });

      const failedResults = results.filter(r => !r.ok);
      const successfulResults = results.filter(r => r.ok);

      if (successfulResults.length > 0) {
        if (target.kind === 'post' && target.postId) {
          trackPostShareCompleted(target.postId);
        }
        if (target.placeId) {
          track(target.placeId, 'share');
        }
      }

      if (failedResults.length === 0) {
        // All succeeded!
        onClose();

        if (selectedList.length === 1 && successfulResults.length === 1 && successfulResults[0]?.conversation_id) {
          const convId = successfulResults[0].conversation_id;
          Alert.alert(
            strings.common.ok,
            strings.chat.sentBadge,
            [
              { text: strings.common.close, style: 'cancel' },
              {
                text: strings.chat.viewChat,
                onPress: () => {
                  router.push(`/conversation/${convId}` as Href);
                },
              },
            ]
          );
        } else {
          Alert.alert(
            strings.common.ok,
            strings.chat.sentToCount.replace('{count}', String(successfulResults.length))
          );
        }
      } else {
        // Some or all failed - keep sheet open
        const newSentMap = { ...sentKeys };
        for (const s of successfulResults) {
          newSentMap[getResultKey(s)] = true;
        }
        setSentKeys(newSentMap);

        const newErrors: Record<string, string> = {};
        const remainingMap: Record<string, ShareDestinationItem> = {};
        for (const f of failedResults) {
          const k = getResultKey(f);
          newErrors[k] = mapShareRecipientError(f.error);
          if (selectedMap[k]) {
            remainingMap[k] = selectedMap[k];
          }
        }
        setErrorMap(newErrors);
        setSelectedMap(remainingMap);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [
    target,
    selectedMap,
    optionalBody,
    shareMutation,
    sentKeys,
    onClose,
    router,
    track,
    trackPostShareCompleted,
  ]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const keyExtractor = useCallback(
    (item: ShareDestinationItem) => getDestinationKey(item),
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: ShareDestinationItem }) => {
      const key = getDestinationKey(item);
      const isSelected = Boolean(selectedMap[key]);
      const isSent = Boolean(sentKeys[key]);
      const err = errorMap[key];

      return (
        <ShareTargetRow
          item={item}
          isSelected={isSelected}
          isSent={isSent}
          errorMessage={err}
          onToggleSelect={handleToggleSelect}
          disabled={shareMutation.isPending}
        />
      );
    },
    [selectedMap, sentKeys, errorMap, handleToggleSelect, shareMutation.isPending]
  );

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View key="share-destinations-loader" style={[styles.loaderRow, { paddingVertical: spacing.md }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.md]);

  const renderEmpty = useCallback(() => {
    if (isLoading) {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      );
    }

    if (isError) {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xl }]}>
          <Text
            style={[
              styles.emptyText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.md,
                textAlign: 'center',
              },
            ]}
          >
            {strings.chat.errors.generic}
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => void refetch()}
            style={[
              styles.retryBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
                paddingVertical: spacing.xs + 2,
                paddingHorizontal: spacing.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
        <Text
          style={[
            styles.emptyText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
            },
          ]}
        >
          {strings.chat.emptyShareTargets}
        </Text>
      </View>
    );
  }, [isLoading, isError, colors, typography, spacing, radius, refetch]);

  const sendButtonText =
    selectedCount > 0
      ? strings.chat.sendToCount.replace('{count}', String(selectedCount))
      : strings.chat.send;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={[
            styles.backdrop,
            {
              backgroundColor: colors.scrim,
              opacity: fadeAnim,
            },
          ]}
        />
      </TouchableWithoutFeedback>

      <KeyboardAvoidingView
        style={styles.sheetContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: Math.max(insets.bottom, spacing.md),
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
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
              {strings.chat.sendInChat}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={strings.common.close}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Search Box */}
          <View
            style={[
              styles.searchContainer,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              },
            ]}
          >
            <View
              style={[
                styles.searchInputWrapper,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <Ionicons
                name="search"
                size={16}
                color={colors.textMuted}
                style={{ marginRight: spacing.xs }}
              />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={strings.chat.searchShareTargetsPlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.searchInput,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    paddingVertical: Platform.OS === 'ios' ? spacing.sm : spacing.xs,
                  },
                ]}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
              />
            </View>
          </View>

          {/* People & Groups List */}
          <View style={styles.listContainer}>
            <FlatList
              data={destinations}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.3}
              ListFooterComponent={renderFooter}
              ListEmptyComponent={renderEmpty}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
            />
          </View>

          {/* Preview & Optional Message Bar */}
          <View
            style={[
              styles.bottomSection,
              {
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.sm,
              },
            ]}
          >
            {/* Preview Line */}
            {Boolean(target) && (
              <View
                style={[
                  styles.previewLine,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderRadius: radius.md,
                    padding: spacing.xs + 2,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {target?.preview.thumbnailUrl ? (
                  <Image
                    source={{ uri: target.preview.thumbnailUrl }}
                    style={[styles.previewThumb, { borderRadius: radius.sm / 2 }]}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.previewIconBox,
                      {
                        backgroundColor: colors.primaryMuted,
                        borderRadius: radius.sm / 2,
                      },
                    ]}
                  >
                    <Ionicons
                      name={target?.kind === 'post' ? 'image' : 'location'}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                )}
                <View style={styles.previewTextWrapper}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.previewTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {target?.preview.title}
                  </Text>
                  {Boolean(target?.preview.subtitle) && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.previewSubtitle,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs - 1,
                        },
                      ]}
                    >
                      {target?.preview.subtitle}
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* Optional Message Field */}
            <View
              style={[
                styles.messageInputWrapper,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: Platform.OS === 'ios' ? spacing.xs + 2 : 2,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              <TextInput
                value={optionalBody}
                onChangeText={setOptionalBody}
                maxLength={500}
                placeholder={strings.chat.shareMessagePlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.messageInput,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              />
              {optionalBody.length > 400 && (
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs - 2,
                    },
                  ]}
                >
                  {strings.chat.shareCharCount.replace(
                    '{count}',
                    String(optionalBody.length)
                  )}
                </Text>
              )}
            </View>

            {/* Primary Send Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => void handleSend()}
              disabled={selectedCount === 0 || shareMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel={sendButtonText}
              accessibilityState={{ disabled: selectedCount === 0 || shareMutation.isPending }}
              style={[
                styles.sendButton,
                {
                  backgroundColor:
                    selectedCount === 0 || shareMutation.isPending
                      ? colors.surfaceSubtle
                      : colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 2,
                },
              ]}
            >
              {shareMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.sendButtonText,
                    {
                      color:
                        selectedCount === 0
                          ? colors.textMuted
                          : '#FFFFFF',
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {sendButtonText}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContent: {
    maxHeight: '85%',
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {},
  closeBtn: {
    padding: 4,
  },
  searchContainer: {},
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
  },
  listContainer: {
    height: 320,
  },
  listContent: {
    flexGrow: 1,
  },
  loaderRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {},
  retryBtn: {},
  retryText: {},
  bottomSection: {},
  previewLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewThumb: {
    width: 32,
    height: 32,
  },
  previewIconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTextWrapper: {
    marginLeft: 8,
    flex: 1,
  },
  previewTitle: {},
  previewSubtitle: {},
  messageInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageInput: {
    flex: 1,
  },
  charCounter: {
    marginLeft: 8,
  },
  sendButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonText: {},
});
