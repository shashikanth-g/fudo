import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import {
  CandidateRow,
  GroupAvatar,
  GroupCandidateItem,
  GroupMemberItem,
  GroupMemberRow,
  RenameSheet,
  useAddMembers,
  useConversationDetails,
  useGroupCandidates,
  useGroupMembers,
  useLeaveConversation,
  useRemoveMember,
  useRenameGroup,
  useSetAdmin,
  useSetGroupPhoto,
} from '@/features/chat';
import {
  deleteGroupPhoto,
  pickSingleImage,
  takePhoto,
  uploadGroupPhoto,
} from '@/lib/media';
import { useOnlineStatus } from '@/features/map/hooks';
import { useTheme } from '@/theme';

export default function GroupInfoScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();
  const isOnline = useOnlineStatus();
  const { user } = useSession();
  const currentUserId = user?.id;

  const params = useLocalSearchParams<{ id: string }>();
  const conversationId = params.id;

  // Modals state
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isAddPickerOpen, setIsAddPickerOpen] = useState(false);
  const [addSearchQuery, setAddSearchQuery] = useState('');
  const [selectedToAdd, setSelectedToAdd] = useState<GroupCandidateItem[]>([]);
  const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false);

  // Queries
  const {
    data: conversation,
    isLoading: isConvLoading,
    isError: isConvError,
    refetch: refetchConv,
  } = useConversationDetails(conversationId);

  const {
    data: members = [],
    isLoading: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useGroupMembers(conversationId);

  // Candidates for Add People modal
  const {
    data: candidatesData,
    isLoading: isCandidatesLoading,
    hasNextPage: hasNextCandidates,
    fetchNextPage: fetchNextCandidates,
    isFetchingNextPage: isFetchingCandidates,
  } = useGroupCandidates(conversationId, addSearchQuery);

  const candidates = useMemo(() => {
    return candidatesData?.pages.flatMap(page => page) ?? [];
  }, [candidatesData]);

  // Mutations
  const leaveMutation = useLeaveConversation();
  const renameMutation = useRenameGroup(conversationId);
  const addMembersMutation = useAddMembers(conversationId);
  const removeMemberMutation = useRemoveMember(conversationId);
  const setAdminMutation = useSetAdmin(conversationId);
  const setPhotoMutation = useSetGroupPhoto(conversationId);

  // Permissions & Role
  const myMemberRow = useMemo(
    () => members.find(m => m.user_id === currentUserId),
    [members, currentUserId]
  );
  const isCallerAdmin = myMemberRow?.role === 'admin';
  const remainingSlots = Math.max(0, 20 - members.length);
  const isGroupFull = members.length >= 20;

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [router]);

  const handleOpenProfile = useCallback(
    (member: GroupMemberItem) => {
      router.push(`/user/${member.user_id}` as Href);
    },
    [router]
  );

  const handleLeaveGroup = useCallback(() => {
    Alert.alert(
      strings.chat.leaveGroupTitle,
      strings.chat.leaveGroupMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.chat.leaveGroupConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveMutation.mutateAsync(conversationId);
              router.replace('/(tabs)/chat');
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  }, [conversationId, leaveMutation, router]);

  const handleMemberMenu = useCallback(
    (member: GroupMemberItem) => {
      if (!isCallerAdmin || member.is_me) return;

      const memberName = member.display_name || member.username;
      const isAdmin = member.role === 'admin';

      const options: {
        text: string;
        style?: 'default' | 'cancel' | 'destructive';
        onPress?: () => void;
      }[] = [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: isAdmin ? strings.chat.removeAdmin : strings.chat.makeAdmin,
          onPress: async () => {
            try {
              await setAdminMutation.mutateAsync({
                targetUserId: member.user_id,
                admin: !isAdmin,
              });
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
        {
          text: strings.chat.removeFromGroup,
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              strings.chat.removeMemberTitle.replace('{name}', memberName),
              strings.chat.removeMemberMessage,
              [
                { text: strings.common.cancel, style: 'cancel' },
                {
                  text: strings.chat.removeMemberConfirm,
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await removeMemberMutation.mutateAsync({
                        targetUserId: member.user_id,
                      });
                    } catch (err: unknown) {
                      const msg =
                        err instanceof Error
                          ? err.message
                          : strings.chat.errors.generic;
                      Alert.alert(strings.common.error, msg);
                    }
                  },
                },
              ]
            );
          },
        },
      ];

      Alert.alert(memberName, undefined, options);
    },
    [isCallerAdmin, setAdminMutation, removeMemberMutation]
  );

  const handleSaveRename = useCallback(
    async (newTitle: string) => {
      await renameMutation.mutateAsync({ title: newTitle });
    },
    [renameMutation]
  );

  const handleToggleAddCandidate = useCallback(
    (item: GroupCandidateItem) => {
      setSelectedToAdd(prev => {
        const exists = prev.some(u => u.user_id === item.user_id);
        if (exists) {
          return prev.filter(u => u.user_id !== item.user_id);
        }
        if (prev.length >= remainingSlots) {
          Alert.alert(
            strings.chat.errors.groupsMax20Members,
            `You can only add up to ${remainingSlots} more people.`
          );
          return prev;
        }
        return [...prev, item];
      });
    },
    [remainingSlots]
  );

  const handleConfirmAddMembers = useCallback(async () => {
    if (selectedToAdd.length === 0) return;
    try {
      const userIds = selectedToAdd.map(u => u.user_id);
      await addMembersMutation.mutateAsync({ userIds });
      setSelectedToAdd([]);
      setIsAddPickerOpen(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [selectedToAdd, addMembersMutation]);

  const handleApplyPhoto = useCallback(
    async (uri: string) => {
      if (!currentUserId) return;
      setIsUpdatingPhoto(true);
      const oldUrl = conversation?.avatar_url;
      try {
        const publicUrl = await uploadGroupPhoto(uri, currentUserId);
        await setPhotoMutation.mutateAsync(publicUrl);
        if (oldUrl) {
          void deleteGroupPhoto(oldUrl);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : strings.chat.errors.photoUploadFailed;
        Alert.alert(strings.common.error, msg);
      } finally {
        setIsUpdatingPhoto(false);
      }
    },
    [currentUserId, conversation?.avatar_url, setPhotoMutation]
  );

  const handlePickLibrary = useCallback(async () => {
    try {
      const uri = await pickSingleImage();
      if (!uri) return;
      await handleApplyPhoto(uri);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : strings.chat.errors.photoUploadFailed;
      Alert.alert(strings.common.error, msg);
    }
  }, [handleApplyPhoto]);

  const handleTakePhoto = useCallback(async () => {
    try {
      const uri = await takePhoto();
      if (!uri) return;
      await handleApplyPhoto(uri);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : strings.chat.errors.photoUploadFailed;
      Alert.alert(strings.common.error, msg);
    }
  }, [handleApplyPhoto]);

  const handleRemovePhoto = useCallback(async () => {
    const oldUrl = conversation?.avatar_url;
    if (!oldUrl) return;
    setIsUpdatingPhoto(true);
    try {
      await setPhotoMutation.mutateAsync(null);
      void deleteGroupPhoto(oldUrl);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    } finally {
      setIsUpdatingPhoto(false);
    }
  }, [conversation?.avatar_url, setPhotoMutation]);

  const handlePhotoOptions = useCallback(() => {
    if (!isCallerAdmin) {
      Alert.alert(strings.common.error, strings.chat.errors.onlyAdminsChangePhoto);
      return;
    }

    const options: {
      text: string;
      style?: 'cancel' | 'destructive' | 'default';
      onPress?: () => void;
    }[] = [
      {
        text: strings.chat.chooseFromLibrary,
        onPress: () => {
          void handlePickLibrary();
        },
      },
      {
        text: strings.chat.takePhoto,
        onPress: () => {
          void handleTakePhoto();
        },
      },
    ];

    if (conversation?.avatar_url) {
      options.push({
        text: strings.chat.removePhoto,
        style: 'destructive',
        onPress: () => {
          void handleRemovePhoto();
        },
      });
    }

    options.push({
      text: strings.common.cancel,
      style: 'cancel',
    });

    Alert.alert(strings.chat.editGroupPhoto, undefined, options);
  }, [
    isCallerAdmin,
    conversation?.avatar_url,
    handlePickLibrary,
    handleTakePhoto,
    handleRemovePhoto,
  ]);

  // Loading state
  const isInitialLoading = (isConvLoading || isMembersLoading) && !conversation;

  if (isInitialLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingHorizontal: spacing.md,
              paddingBottom: spacing.sm,
            },
          ]}
        >
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  // Error / Not found state
  if (isConvError || isMembersError || (conversation && conversation.kind !== 'group')) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingHorizontal: spacing.md,
              paddingBottom: spacing.sm,
            },
          ]}
        >
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={[styles.centerBox, { paddingHorizontal: spacing.xl }]}>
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
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.chat.groupUnavailable}
          </Text>
          <TouchableOpacity
            onPress={() => {
              void refetchConv();
              void refetchMembers();
            }}
            style={[
              styles.retryButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
                paddingVertical: spacing.sm + 2,
                paddingHorizontal: spacing.xl,
                marginTop: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.common.retry}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const groupTitle = conversation?.title || 'Group';
  const memberCountText =
    members.length === 1
      ? strings.chat.groupMembersCountOne
      : strings.chat.groupMembersCount.replace(
          '{count}',
          String(members.length)
        );

  const renderMemberItem = ({ item }: { item: GroupMemberItem }) => (
    <GroupMemberRow
      item={item}
      canManage={isCallerAdmin}
      onPress={handleOpenProfile}
      onOpenMenu={handleMemberMenu}
    />
  );

  const memberKeyExtractor = (item: GroupMemberItem) => String(item.user_id);

  const renderListHeader = () => (
    <View style={styles.listHeaderContainer}>
      {/* Group Icon & Title Info */}
      <View style={styles.groupInfoBlock}>
        <View style={styles.avatarContainer}>
          <TouchableOpacity
            activeOpacity={isCallerAdmin ? 0.8 : 1}
            onPress={isCallerAdmin ? handlePhotoOptions : undefined}
            disabled={!isCallerAdmin || isUpdatingPhoto}
            accessibilityRole={isCallerAdmin ? 'button' : undefined}
            accessibilityLabel={
              isCallerAdmin
                ? `${groupTitle}, ${strings.chat.editGroupPhoto}`
                : groupTitle
            }
          >
            <GroupAvatar url={conversation?.avatar_url} size={88} />
            {isUpdatingPhoto && (
              <View
                style={[
                  styles.avatarOverlay,
                  {
                    borderRadius: radius.full,
                    backgroundColor: 'rgba(0, 0, 0, 0.45)',
                  },
                ]}
              >
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            )}
            {isCallerAdmin && (
              <View
                style={[
                  styles.avatarEditBadge,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.surface,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {isCallerAdmin && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handlePhotoOptions}
            disabled={isUpdatingPhoto}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.editGroupPhoto}
            style={{ marginTop: spacing.xs }}
          >
            <Text
              style={[
                styles.editPhotoLabel,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.editGroupPhoto}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.titleRow}>
          <Text
            numberOfLines={2}
            style={[
              styles.groupTitleText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
                textAlign: 'center',
              },
            ]}
          >
            {groupTitle}
          </Text>
          {isCallerAdmin && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setIsRenameOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={strings.chat.renameGroupTitle}
              style={[styles.editPencil, { marginLeft: spacing.xs }]}
            >
              <Ionicons name="pencil" size={18} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        <Text
          style={[
            styles.memberCountSubtitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: 4,
            },
          ]}
        >
          {memberCountText}
        </Text>
      </View>

      {/* Section Header with Add People */}
      <View
        style={[
          styles.sectionHeaderRow,
          {
            paddingHorizontal: spacing.md,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.xs,
              textTransform: 'uppercase',
            },
          ]}
        >
          {strings.chat.groupMembersTitle} ({members.length})
        </Text>

        {isCallerAdmin && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              if (isGroupFull) {
                Alert.alert(strings.chat.groupFull);
                return;
              }
              setSelectedToAdd([]);
              setAddSearchQuery('');
              setIsAddPickerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.addPeople}
            style={styles.addPeopleBtn}
          >
            <Ionicons
              name="person-add-outline"
              size={16}
              color={isGroupFull ? colors.textMuted : colors.primary}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.addPeopleText,
                {
                  color: isGroupFull ? colors.textMuted : colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.addPeople}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderListFooter = () => (
    <View style={[styles.listFooterContainer, { padding: spacing.lg }]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handleLeaveGroup}
        accessibilityRole="button"
        accessibilityLabel={strings.chat.leaveGroup}
        style={[
          styles.leaveButton,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.danger,
            borderWidth: 1,
            borderRadius: radius.full,
            paddingVertical: spacing.sm + 4,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <Text
          style={[
            styles.leaveButtonText,
            {
              color: colors.danger,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.chat.leaveGroup}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            borderBottomWidth: StyleSheet.hairlineWidth,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backButton}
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
              fontSize: typography.sizes.lg,
              marginLeft: spacing.sm,
            },
          ]}
        >
          {strings.chat.groupInfo}
        </Text>
      </View>

      {/* Offline banner */}
      {!isOnline && (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderBottomColor: colors.border,
              paddingVertical: spacing.xs + 2,
              paddingHorizontal: spacing.md,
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
            style={[
              styles.offlineText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.chat.offlineNotice}
          </Text>
        </View>
      )}

      {/* ONE FlatList of Members with Header & Footer */}
      <FlatList
        data={members}
        renderItem={renderMemberItem}
        keyExtractor={memberKeyExtractor}
        ListHeaderComponent={renderListHeader}
        ListFooterComponent={renderListFooter}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) }}
      />

      {/* Rename Modal Sheet */}
      <RenameSheet
        visible={isRenameOpen}
        initialTitle={groupTitle}
        onClose={() => setIsRenameOpen(false)}
        onSave={handleSaveRename}
        isSaving={renameMutation.isPending}
      />

      {/* Add People Modal Picker Sheet */}
      <Modal
        visible={isAddPickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsAddPickerOpen(false)}
      >
        <View style={[styles.screen, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.header,
              {
                paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 12),
                paddingHorizontal: spacing.md,
                paddingBottom: spacing.sm,
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => setIsAddPickerOpen(false)}
              style={styles.backButton}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text
                style={[
                  styles.headerTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                  },
                ]}
              >
                {strings.chat.addPeople}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                }}
              >
                {remainingSlots} slots available
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleConfirmAddMembers}
              disabled={
                selectedToAdd.length === 0 || addMembersMutation.isPending
              }
              style={[
                styles.confirmAddBtn,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs + 2,
                  opacity:
                    selectedToAdd.length === 0 || addMembersMutation.isPending
                      ? 0.5
                      : 1,
                },
              ]}
            >
              {addMembersMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.sm,
                  }}
                >
                  Add ({selectedToAdd.length})
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Search bar */}
          <View
            style={{
              padding: spacing.md,
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
            }}
          >
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <Ionicons
                name="search"
                size={18}
                color={colors.textMuted}
                style={{ marginRight: spacing.xs }}
              />
              <TextInput
                value={addSearchQuery}
                onChangeText={setAddSearchQuery}
                placeholder={strings.chat.searchPlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.searchInput,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              />
            </View>
          </View>

          <FlatList
            data={candidates}
            renderItem={({ item }) => {
              const isSelected = selectedToAdd.some(
                u => u.user_id === item.user_id
              );
              const isAtLimit =
                selectedToAdd.length >= remainingSlots && !isSelected;
              return (
                <CandidateRow
                  item={item}
                  isSelected={isSelected}
                  onToggle={handleToggleAddCandidate}
                  disabled={isAtLimit}
                />
              );
            }}
            keyExtractor={item => String(item.user_id)}
            onEndReached={() => {
              if (hasNextCandidates && !isFetchingCandidates) {
                void fetchNextCandidates();
              }
            }}
            onEndReachedThreshold={0.3}
            ListEmptyComponent={() => (
              <View style={[styles.centerBox, { padding: spacing.xxl }]}>
                {isCandidatesLoading ? (
                  <ActivityIndicator size="large" color={colors.primary} />
                ) : (
                  <Text
                    style={{
                      color: colors.textMuted,
                      textAlign: 'center',
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    }}
                  >
                    {strings.chat.emptyCandidates}
                  </Text>
                )}
              </View>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  offlineText: {},
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {},
  retryButton: {},
  retryText: {},
  listHeaderContainer: {},
  groupInfoBlock: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  avatarContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPhotoLabel: {},
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 20,
  },
  groupTitleText: {
    maxWidth: 260,
  },
  editPencil: {
    padding: 4,
  },
  memberCountSubtitle: {},
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {},
  addPeopleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addPeopleText: {},
  listFooterContainer: {},
  leaveButton: {},
  leaveButtonText: {},
  confirmAddBtn: {},
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
  },
  searchInput: {
    flex: 1,
    height: '100%',
  },
});
