import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import {
  CandidateRow,
  GroupAvatar,
  GroupCandidateItem,
  useCreateGroup,
  useGroupCandidates,
} from '@/features/chat';
import { useTheme } from '@/theme';

export default function NewGroupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, typography, spacing, radius } = useTheme();

  // Steps: 1 = Choose people, 2 = Name your group
  const [step, setStep] = useState<1 | 2>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<GroupCandidateItem[]>([]);
  const [groupTitle, setGroupTitle] = useState('');

  const {
    data: candidatesData,
    isLoading: isCandidatesLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGroupCandidates(null, searchQuery);

  const createGroupMutation = useCreateGroup();

  const candidates = useMemo(() => {
    return candidatesData?.pages.flatMap(page => page) ?? [];
  }, [candidatesData]);

  const selectedMap = useMemo(() => {
    const map = new Map<string, GroupCandidateItem>();
    for (const u of selectedUsers) {
      map.set(u.user_id, u);
    }
    return map;
  }, [selectedUsers]);

  const handleBack = useCallback(() => {
    if (step === 2) {
      setStep(1);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chat');
    }
  }, [step, router]);

  const handleToggleUser = useCallback(
    (item: GroupCandidateItem) => {
      setSelectedUsers(prev => {
        const exists = prev.some(u => u.user_id === item.user_id);
        if (exists) {
          return prev.filter(u => u.user_id !== item.user_id);
        }
        if (prev.length >= 19) {
          Alert.alert(
            strings.chat.errors.groupsMax20Members,
            strings.chat.errors.choose1To19People
          );
          return prev;
        }
        return [...prev, item];
      });
    },
    []
  );

  const handleRemoveChip = useCallback((userId: string) => {
    setSelectedUsers(prev => prev.filter(u => u.user_id !== userId));
  }, []);

  const handleNextStep = useCallback(() => {
    if (selectedUsers.length < 1) {
      Alert.alert(strings.common.error, strings.chat.errors.choose1To19People);
      return;
    }
    setStep(2);
  }, [selectedUsers.length]);

  const handleCreateGroup = useCallback(async () => {
    const trimmedTitle = groupTitle.trim();
    if (!trimmedTitle || trimmedTitle.length < 1 || trimmedTitle.length > 60) {
      Alert.alert(strings.common.error, strings.chat.errors.groupNameRequired);
      return;
    }

    if (selectedUsers.length < 1 || selectedUsers.length > 19) {
      Alert.alert(strings.common.error, strings.chat.errors.choose1To19People);
      return;
    }

    try {
      const userIds = selectedUsers.map(u => u.user_id);
      const conversationId = await createGroupMutation.mutateAsync({
        title: trimmedTitle,
        userIds,
      });
      router.replace(`/conversation/${conversationId}` as Href);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.chat.errors.generic;
      Alert.alert(strings.common.error, msg);
    }
  }, [groupTitle, selectedUsers, createGroupMutation, router]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderCandidateItem = useCallback(
    ({ item }: { item: GroupCandidateItem }) => {
      const isSelected = selectedMap.has(item.user_id);
      const isAtLimit = selectedUsers.length >= 19 && !isSelected;

      return (
        <CandidateRow
          item={item}
          isSelected={isSelected}
          onToggle={handleToggleUser}
          disabled={isAtLimit}
        />
      );
    },
    [selectedMap, selectedUsers.length, handleToggleUser]
  );

  const keyExtractor = useCallback(
    (item: GroupCandidateItem) => String(item.user_id),
    []
  );

  const renderEmpty = useCallback(() => {
    if (isCandidatesLoading) {
      return (
        <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      );
    }

    return (
      <View style={[styles.emptyContainer, { padding: spacing.xxl }]}>
        <View
          style={[
            styles.emptyIconCircle,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Ionicons name="people-outline" size={36} color={colors.textMuted} />
        </View>
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
              textAlign: 'center',
              marginBottom: spacing.xs,
            },
          ]}
        >
          {strings.chat.emptyCandidates}
        </Text>
      </View>
    );
  }, [isCandidatesLoading, colors, typography, spacing, radius]);

  const renderFooter = useCallback(() => {
    if (!isFetchingNextPage) return null;
    return (
      <View style={[styles.footerLoader, { paddingVertical: spacing.md }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }, [isFetchingNextPage, colors.primary, spacing.md]);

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

        <View style={styles.headerTextCol}>
          <Text
            style={[
              styles.stepIndicator,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.chat.stepIndicator
              .replace('{step}', String(step))
              .replace('{total}', '2')}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.headerTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {step === 1 ? strings.chat.choosePeople : strings.chat.nameYourGroup}
          </Text>
        </View>
      </View>

      {step === 1 ? (
        /* STEP 1: Choose People */
        <View style={styles.contentFlex}>
          {/* Selected Chips */}
          {selectedUsers.length > 0 && (
            <View
              style={[
                styles.chipsContainer,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  paddingVertical: spacing.sm,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: spacing.md }}
              >
                {selectedUsers.map(u => (
                  <TouchableOpacity
                    key={`chip-${u.user_id}`}
                    activeOpacity={0.8}
                    onPress={() => handleRemoveChip(u.user_id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                        borderRadius: radius.full,
                        paddingLeft: spacing.xs,
                        paddingRight: spacing.sm,
                        paddingVertical: 4,
                        marginRight: spacing.xs,
                      },
                    ]}
                  >
                    {u.avatar_url ? (
                      <Image
                        source={{ uri: u.avatar_url }}
                        style={[styles.chipAvatar, { borderRadius: radius.full }]}
                      />
                    ) : (
                      <View
                        style={[
                          styles.chipAvatarPlaceholder,
                          {
                            backgroundColor: colors.primaryMuted,
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <Ionicons name="person" size={12} color={colors.primary} />
                      </View>
                    )}
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.chipText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                          marginHorizontal: 4,
                        },
                      ]}
                    >
                      {u.display_name || u.username}
                    </Text>
                    <Ionicons name="close" size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Search Bar */}
          <View
            style={[
              styles.searchBarWrapper,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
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
                value={searchQuery}
                onChangeText={setSearchQuery}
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
              {Boolean(searchQuery) && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Candidates FlatList */}
          <FlatList
            data={candidates}
            renderItem={renderCandidateItem}
            keyExtractor={keyExtractor}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.3}
            ListEmptyComponent={renderEmpty}
            ListFooterComponent={renderFooter}
            contentContainerStyle={
              candidates.length === 0 ? styles.emptyListContent : undefined
            }
          />

          {/* Bottom Next Bar */}
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.sm,
                paddingBottom: Math.max(insets.bottom, spacing.md),
              },
            ]}
          >
            <Text
              style={[
                styles.counterText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.chat.selectedCount.replace(
                '{count}',
                String(selectedUsers.length)
              )}{' '}
              (1-19)
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleNextStep}
              disabled={selectedUsers.length < 1}
              accessibilityRole="button"
              accessibilityLabel="Proceed to name group"
              style={[
                styles.nextButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 4,
                  opacity: selectedUsers.length < 1 ? 0.5 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.nextButtonText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                Next
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* STEP 2: Name your group */
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.contentFlex}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: spacing.lg,
              paddingBottom: Math.max(insets.bottom, spacing.xl) + 60,
            }}
          >
            {/* Group Avatar Preview */}
            <View style={styles.groupAvatarHeader}>
              <GroupAvatar size={72} />
            </View>

            {/* Group Title Input */}
            <Text
              style={[
                styles.inputLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.chat.groupNamePlaceholder} *
            </Text>
            <TextInput
              value={groupTitle}
              onChangeText={setGroupTitle}
              placeholder={strings.chat.groupNamePlaceholder}
              placeholderTextColor={colors.textMuted}
              maxLength={60}
              autoFocus
              style={[
                styles.titleInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.base,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm + 4,
                },
              ]}
            />
            <Text
              style={[
                styles.counterLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  textAlign: 'right',
                  marginTop: 4,
                  marginBottom: spacing.lg,
                },
              ]}
            >
              {groupTitle.length}/60
            </Text>

            {/* Members Summary */}
            <View
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.summaryTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                {strings.chat.groupMembersTitle} ({selectedUsers.length + 1})
              </Text>

              <Text
                style={[
                  styles.summarySubtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                {strings.chat.groupSummarySubtitle.replace(
                  '{count}',
                  String(selectedUsers.length)
                )}
              </Text>

              <View style={styles.memberChipsWrap}>
                {selectedUsers.map(u => (
                  <View
                    key={`sum-${u.user_id}`}
                    style={[
                      styles.summaryChip,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 4,
                        marginRight: spacing.xs,
                        marginBottom: spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.summaryChipText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      {u.display_name || u.username}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Bottom Create Button */}
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.sm,
                paddingBottom: Math.max(insets.bottom, spacing.md),
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleCreateGroup}
              disabled={createGroupMutation.isPending || !groupTitle.trim()}
              accessibilityRole="button"
              accessibilityLabel={strings.chat.createGroupButton}
              style={[
                styles.nextButton,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                  paddingVertical: spacing.sm + 4,
                  opacity:
                    createGroupMutation.isPending || !groupTitle.trim() ? 0.6 : 1,
                },
              ]}
            >
              {createGroupMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.nextButtonText,
                    {
                      color: '#FFFFFF',
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.chat.createGroupButton}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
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
    marginRight: 8,
  },
  headerTextCol: {
    flex: 1,
  },
  stepIndicator: {},
  headerTitle: {},
  contentFlex: {
    flex: 1,
  },
  chipsContainer: {},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  chipAvatar: {
    width: 20,
    height: 20,
  },
  chipAvatarPlaceholder: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    maxWidth: 100,
  },
  searchBarWrapper: {},
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
  },
  searchInput: {
    flex: 1,
    height: '100%',
  },
  bottomBar: {
    alignItems: 'center',
  },
  counterText: {
    textAlign: 'center',
  },
  nextButton: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButtonText: {},
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptyListContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupAvatarHeader: {
    alignItems: 'center',
    marginVertical: 16,
  },
  inputLabel: {},
  titleInput: {
    borderWidth: 1,
  },
  counterLabel: {},
  summaryCard: {
    borderWidth: 1,
  },
  summaryTitle: {},
  summarySubtitle: {},
  memberChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  summaryChip: {},
  summaryChipText: {
    maxWidth: 150,
  },
});
