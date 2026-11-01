import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, SegmentedControl } from '@/components';
import { strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminSuggestionItem, SuggestionStatus } from '@/types/database';
import { useAdminReviewSuggestion, useAdminSuggestions } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { confirmAdminAction } from './confirm-dialog';

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function AdminSuggestionsScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const [activeTab, setActiveTab] = useState<SuggestionStatus>('new');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const {
    suggestions,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminSuggestions(activeTab);

  const handleRefresh = useRefreshHandler(refetch);

  const reviewMutation = useAdminReviewSuggestion();

  const tabOptions = useMemo(
    () => [
      { value: 'new' as const, label: strings.admin.suggestions.tabs.new },
      { value: 'done' as const, label: strings.admin.suggestions.tabs.done },
      { value: 'dismissed' as const, label: strings.admin.suggestions.tabs.dismissed },
    ],
    []
  );

  const handleReview = (suggestion: AdminSuggestionItem, targetStatus: SuggestionStatus) => {
    let confirmMsg: string = strings.admin.suggestions.confirmMarkDone;
    let isDestructive = false;

    if (targetStatus === 'dismissed') {
      confirmMsg = strings.admin.suggestions.confirmDismiss;
      isDestructive = true;
    } else if (targetStatus === 'new') {
      confirmMsg = strings.admin.suggestions.confirmMoveBack;
    }

    confirmAdminAction({
      title: strings.admin.suggestions.title,
      message: confirmMsg,
      isDestructive,
      onConfirm: async () => {
        setReviewingId(suggestion.id);
        try {
          await reviewMutation.mutateAsync({
            p_id: suggestion.id,
            p_status: targetStatus,
          });
        } finally {
          setReviewingId(null);
        }
      },
    });
  };

  const renderItem = ({ item }: { item: AdminSuggestionItem }) => {
    const isBusy = reviewingId === item.id;
    const authorText = strings.admin.suggestions.suggestedBy.replace(
      '{username}',
      item.username || 'user'
    );
    const dateText = formatDate(item.created_at);

    return (
      <View
        style={[
          styles.itemCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.sm,
          },
        ]}
      >
        {/* Top: Name & Date */}
        <View style={styles.cardHeader}>
          <Text
            numberOfLines={1}
            style={[
              styles.itemName,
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

          <Text
            style={[
              styles.itemDate,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {dateText}
          </Text>
        </View>

        {/* Sender @username */}
        <View style={[styles.metaRow, { marginTop: spacing.xs }]}>
          <Ionicons
            name="person-outline"
            size={13}
            color={colors.primary}
            style={{ marginRight: 4 }}
          />
          <Text
            style={[
              styles.itemAuthor,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {authorText}
          </Text>
        </View>

        {/* Area / Landmark */}
        {item.area ? (
          <View style={[styles.detailRow, { marginTop: spacing.xs + 2 }]}>
            <Text
              style={[
                styles.detailLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginRight: 4,
                },
              ]}
            >
              {strings.admin.suggestions.areaLabel}
            </Text>
            <Text
              style={[
                styles.detailValue,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {item.area}
            </Text>
          </View>
        ) : null}

        {/* Note */}
        {item.note ? (
          <View style={[styles.detailRow, { marginTop: spacing.xs }]}>
            <Text
              style={[
                styles.detailLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginRight: 4,
                },
              ]}
            >
              {strings.admin.suggestions.noteLabel}
            </Text>
            <Text
              style={[
                styles.detailValue,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  flex: 1,
                },
              ]}
            >
              {item.note}
            </Text>
          </View>
        ) : null}

        {/* Actions Row */}
        <View style={[styles.actionsRow, { marginTop: spacing.md }]}>
          {activeTab === 'new' ? (
            <>
              <Button
                title={strings.admin.suggestions.dismiss}
                onPress={() => handleReview(item, 'dismissed')}
                variant="outline"
                disabled={isBusy}
                loading={isBusy && reviewMutation.variables?.p_status === 'dismissed'}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title={strings.admin.suggestions.markDone}
                onPress={() => handleReview(item, 'done')}
                variant="primary"
                disabled={isBusy}
                loading={isBusy && reviewMutation.variables?.p_status === 'done'}
                style={{ flex: 1 }}
              />
            </>
          ) : (
            <Button
              title={strings.admin.suggestions.moveBackToNew}
              onPress={() => handleReview(item, 'new')}
              variant="outline"
              disabled={isBusy}
              loading={isBusy && reviewMutation.variables?.p_status === 'new'}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </View>
    );
  };

  const renderEmptyState = () => {
    let title: string = strings.admin.suggestions.emptyNew;
    let subtitle: string = strings.admin.suggestions.emptySubtitleNew;

    if (activeTab === 'done') {
      title = strings.admin.suggestions.emptyDone;
      subtitle = strings.admin.suggestions.emptySubtitleDone;
    } else if (activeTab === 'dismissed') {
      title = strings.admin.suggestions.emptyDismissed;
      subtitle = strings.admin.suggestions.emptySubtitleDismissed;
    }

    return (
      <View style={styles.centerBox}>
        <Ionicons
          name="bulb-outline"
          size={48}
          color={colors.textMuted}
          style={{ marginBottom: spacing.sm }}
        />
        <Text
          style={[
            styles.emptyTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
              marginBottom: spacing.xs,
            },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.emptySubtitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              textAlign: 'center',
            },
          ]}
        >
          {subtitle}
        </Text>
      </View>
    );
  };

  const renderSkeleton = () => (
    <View style={{ padding: spacing.md }}>
      {[1, 2, 3].map((key) => (
        <View
          key={key}
          style={[
            styles.itemCard,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.sm,
              height: 120,
              opacity: 0.5,
            },
          ]}
        />
      ))}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader
        title={strings.admin.suggestions.title}
        onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/admin' as Href))}
      />

      <AdminOfflineBanner />

      {/* Segmented Control */}
      <View
        style={[
          styles.segmentedWrapper,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <SegmentedControl
          options={tabOptions}
          selected={activeTab}
          onChange={setActiveTab}
        />
      </View>

      {isLoading ? (
        renderSkeleton()
      ) : isError ? (
        <View style={styles.centerBox}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                marginBottom: spacing.md,
              },
            ]}
          >
            {strings.admin.errors.generic}
          </Text>
          <Button
            title={strings.common.retry}
            onPress={() => refetch()}
            variant="outline"
          />
        </View>
      ) : (
        <FlatList
          data={suggestions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            { padding: spacing.md, flexGrow: suggestions.length === 0 ? 1 : undefined },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={renderEmptyState}
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  segmentedWrapper: {
    borderBottomWidth: 1,
  },
  listContent: {
    paddingBottom: 40,
  },
  itemCard: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemName: {},
  itemDate: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemAuthor: {},
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  detailLabel: {},
  detailValue: {},
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {},
  emptySubtitle: {
    maxWidth: 280,
  },
});
