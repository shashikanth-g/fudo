import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, StatusChip } from '@/components';
import { strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminListPlacesResult, PlaceStatus } from '@/types/database';
import { useAdminPlaces, useAdminReviewPlace } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { confirmAdminAction } from './confirm-dialog';
import { ReasonSheet } from './reason-sheet';

type FilterStatus = 'all' | PlaceStatus;

export function AdminPlacesScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedPlace, setSelectedPlace] =
    useState<AdminListPlacesResult | null>(null);
  const [showRejectSheet, setShowRejectSheet] = useState(false);

  const statusParam = filterStatus === 'all' ? null : filterStatus;
  const {
    places,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminPlaces(searchQuery.trim() || null, statusParam);

  const handleRefresh = useRefreshHandler(refetch);

  const reviewPlaceMutation = useAdminReviewPlace();

  const filterOptions: { label: string; value: FilterStatus }[] = [
    { label: strings.admin.places.filterAll, value: 'all' },
    { label: strings.myPlaces.status.pending, value: 'pending' },
    { label: strings.myPlaces.status.approved, value: 'approved' },
    { label: strings.myPlaces.status.rejected, value: 'rejected' },
  ];

  const handleApprove = () => {
    if (!selectedPlace || reviewPlaceMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.placeReview.approveConfirmTitle,
      message: strings.admin.placeReview.approveConfirmMessage,
      confirmLabel: strings.admin.places.approveAction,
      onConfirm: async () => {
        try {
          await reviewPlaceMutation.mutateAsync({
            p_place_id: selectedPlace.id,
            p_decision: 'approve',
          });
          setSelectedPlace(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const handleReopen = () => {
    if (!selectedPlace || reviewPlaceMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.places.reopenConfirmTitle,
      message: strings.admin.places.reopenConfirmMessage,
      confirmLabel: strings.admin.places.reopenAction,
      onConfirm: async () => {
        try {
          await reviewPlaceMutation.mutateAsync({
            p_place_id: selectedPlace.id,
            p_decision: 'reopen',
          });
          setSelectedPlace(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const handleRejectConfirm = (reason: string) => {
    if (!selectedPlace || reviewPlaceMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.placeReview.rejectConfirmTitle,
      message: strings.admin.placeReview.rejectConfirmMessage,
      confirmLabel: strings.admin.places.rejectAction,
      isDestructive: true,
      onConfirm: async () => {
        try {
          await reviewPlaceMutation.mutateAsync({
            p_place_id: selectedPlace.id,
            p_decision: 'reject',
            p_reason: reason,
          });
          setShowRejectSheet(false);
          setSelectedPlace(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const renderItem = ({ item }: { item: AdminListPlacesResult }) => {
    const ownerLine = item.owner_username
      ? strings.admin.places.ownerLabel.replace(
          '{username}',
          item.owner_username
        )
      : strings.admin.places.unclaimed;

    const sourceLine = item.source
      ? strings.admin.places.sourceLabel.replace('{source}', item.source)
      : null;

    const ratingLine =
      item.rating_count > 0
        ? strings.admin.places.rating
            .replace('{rating}', item.rating_avg.toFixed(1))
            .replace('{count}', String(item.rating_count))
        : null;

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setSelectedPlace(item)}
        accessibilityRole="button"
        accessibilityLabel={`Place ${item.name}, Status: ${item.status}`}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.sm,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <Text
            numberOfLines={1}
            style={[
              styles.placeName,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                flex: 1,
                marginRight: spacing.sm,
              },
            ]}
          >
            {item.name}
          </Text>

          <StatusChip status={item.status} />
        </View>

        <View style={[styles.metaRow, { marginTop: spacing.xs }]}>
          <Text
            style={[
              styles.ownerText,
              {
                color: item.owner_username ? colors.primary : colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {ownerLine}
          </Text>

          {ratingLine && (
            <View style={styles.ratingBadge}>
              <Ionicons
                name="star"
                size={12}
                color={colors.primary}
                style={{ marginRight: 2 }}
              />
              <Text
                style={[
                  styles.ratingText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {ratingLine}
              </Text>
            </View>
          )}
        </View>

        {sourceLine && (
          <Text
            style={[
              styles.sourceText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {sourceLine}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={strings.admin.places.title} />

      {/* Search Input */}
      <View
        style={[
          styles.searchBoxContainer,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xs,
          },
        ]}
      >
        <View
          style={[
            styles.searchInputWrapper,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              paddingHorizontal: spacing.sm,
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
            placeholder={strings.admin.places.searchPlaceholder}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.searchInput,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
              },
            ]}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Status Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.chipsScroll,
            { paddingVertical: spacing.sm },
          ]}
        >
          {filterOptions.map(chip => {
            const isSelected = filterStatus === chip.value;
            return (
              <TouchableOpacity
                key={chip.value}
                activeOpacity={0.7}
                onPress={() => setFilterStatus(chip.value)}
                accessibilityRole="button"
                accessibilityLabel={`Filter ${chip.label}`}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected
                      ? colors.primary
                      : colors.surfaceSubtle,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 5,
                    marginRight: spacing.xs,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: isSelected ? '#FFFFFF' : colors.text,
                      fontFamily: isSelected
                        ? typography.fontFamily.bold
                        : typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={places}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={<AdminOfflineBanner />}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : isError ? (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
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
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.admin.errors.generic}
              </Text>
              <Button
                title={strings.common.retry}
                onPress={() => refetch()}
                variant="secondary"
                style={{ marginTop: spacing.md }}
              />
            </View>
          ) : (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
              <Ionicons
                name="search-outline"
                size={48}
                color={colors.textMuted}
                style={{ marginBottom: spacing.xs }}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.admin.places.emptyTitle}
              </Text>
              <Text
                style={[
                  styles.emptySubtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: spacing.xs,
                    textAlign: 'center',
                  },
                ]}
              >
                {strings.admin.places.emptySubtitle}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={[styles.footerLoader, { paddingVertical: spacing.md }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <View style={{ height: spacing.xl }} />
          )
        }
      />

      {/* Action Sheet Modal for Selected Place */}
      {selectedPlace && (
        <Modal
          visible={Boolean(selectedPlace)}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedPlace(null)}
        >
          <TouchableWithoutFeedback onPress={() => setSelectedPlace(null)}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View
                  style={[
                    styles.modalContainer,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderTopLeftRadius: radius.lg,
                      borderTopRightRadius: radius.lg,
                      padding: spacing.lg,
                    },
                  ]}
                >
                  <View style={styles.modalHeader}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.modalTitle,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.bold,
                          fontSize: typography.sizes.lg,
                          flex: 1,
                        },
                      ]}
                    >
                      {strings.admin.places.actionsTitle.replace(
                        '{name}',
                        selectedPlace.name
                      )}
                    </Text>

                    <TouchableOpacity
                      onPress={() => setSelectedPlace(null)}
                      accessibilityRole="button"
                      accessibilityLabel={strings.common.close}
                      style={{ padding: 4 }}
                    >
                      <Ionicons
                        name="close"
                        size={22}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={{ marginTop: spacing.md }}>
                    {/* Open Place Profile */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        const pId = selectedPlace.id;
                        setSelectedPlace(null);
                        router.push(`/place/${pId}` as Href);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={strings.admin.places.openProfileAction}
                      style={[
                        styles.actionRow,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.md,
                          marginBottom: spacing.sm,
                        },
                      ]}
                    >
                      <Ionicons
                        name="storefront-outline"
                        size={20}
                        color={colors.primary}
                        style={{ marginRight: spacing.sm }}
                      />
                      <Text
                        style={[
                          styles.actionText,
                          {
                            color: colors.text,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.base,
                          },
                        ]}
                      >
                        {strings.admin.places.openProfileAction}
                      </Text>
                    </TouchableOpacity>

                    {/* Approve (if not approved) */}
                    {selectedPlace.status !== 'approved' && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleApprove}
                        disabled={reviewPlaceMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel={strings.admin.places.approveAction}
                        style={[
                          styles.actionRow,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.border,
                            borderRadius: radius.md,
                            padding: spacing.md,
                            marginBottom: spacing.sm,
                          },
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={20}
                          color={colors.success}
                          style={{ marginRight: spacing.sm }}
                        />
                        <Text
                          style={[
                            styles.actionText,
                            {
                              color: colors.success,
                              fontFamily: typography.fontFamily.semiBold,
                              fontSize: typography.sizes.base,
                            },
                          ]}
                        >
                          {strings.admin.places.approveAction}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* Reject (if not rejected) */}
                    {selectedPlace.status !== 'rejected' && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setShowRejectSheet(true)}
                        disabled={reviewPlaceMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel={strings.admin.places.rejectAction}
                        style={[
                          styles.actionRow,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.border,
                            borderRadius: radius.md,
                            padding: spacing.md,
                            marginBottom: spacing.sm,
                          },
                        ]}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={20}
                          color={colors.danger}
                          style={{ marginRight: spacing.sm }}
                        />
                        <Text
                          style={[
                            styles.actionText,
                            {
                              color: colors.danger,
                              fontFamily: typography.fontFamily.semiBold,
                              fontSize: typography.sizes.base,
                            },
                          ]}
                        >
                          {strings.admin.places.rejectAction}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* Reopen (if not pending) */}
                    {selectedPlace.status !== 'pending' && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={handleReopen}
                        disabled={reviewPlaceMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel={strings.admin.places.reopenAction}
                        style={[
                          styles.actionRow,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.border,
                            borderRadius: radius.md,
                            padding: spacing.md,
                          },
                        ]}
                      >
                        <Ionicons
                          name="refresh-outline"
                          size={20}
                          color={colors.primary}
                          style={{ marginRight: spacing.sm }}
                        />
                        <Text
                          style={[
                            styles.actionText,
                            {
                              color: colors.primary,
                              fontFamily: typography.fontFamily.semiBold,
                              fontSize: typography.sizes.base,
                            },
                          ]}
                        >
                          {strings.admin.places.reopenAction}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      )}

      {/* Reject Reason Sheet */}
      <ReasonSheet
        visible={showRejectSheet}
        title={strings.admin.places.rejectReasonTitle}
        subtitle={strings.admin.placeReview.rejectConfirmMessage}
        placeholder={strings.admin.places.rejectReasonPlaceholder}
        submitLabel={strings.admin.places.rejectAction}
        isLoading={reviewPlaceMutation.isPending}
        onClose={() => setShowRejectSheet(false)}
        onSubmit={handleRejectConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  searchBoxContainer: {
    borderBottomWidth: 1,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    height: 44,
  },
  searchInput: {
    flex: 1,
    height: '100%',
  },
  chipsScroll: {
    flexDirection: 'row',
  },
  filterChip: {
    borderWidth: 1,
  },
  chipText: {},
  listContent: {
    paddingBottom: 40,
  },
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  placeName: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ownerText: {},
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {},
  sourceText: {},
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptySubtitle: {},
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {},
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  actionText: {},
});
