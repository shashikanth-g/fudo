import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { AdminHeader, AdminOfflineBanner, useIsAdmin } from '@/features/admin';
import {
  AdminAppealItem,
  AppealDetailSheet,
  AppealStatus,
  formatNoticeDate,
  useAdminAppeals,
} from '@/features/moderation';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';

type StatusFilter = AppealStatus | 'all';

interface AppealListItemProps {
  appeal: AdminAppealItem;
  onPress: (appeal: AdminAppealItem) => void;
}

const AppealListItem = memo(function AppealListItem({
  appeal,
  onPress,
}: AppealListItemProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const formattedDate = formatNoticeDate(appeal.created_at);

  const getStatusBadge = () => {
    switch (appeal.status) {
      case 'open':
        return {
          bg: '#FFF3E0',
          border: '#FFE0B2',
          text: '#E65100',
          label: 'Open',
        };
      case 'overturned':
        return {
          bg: '#E8F5E9',
          border: '#C8E6C9',
          text: '#2E7D32',
          label: 'Overturned',
        };
      case 'upheld':
        return {
          bg: '#ECEFF1',
          border: '#CFD8DC',
          text: '#546E7A',
          label: 'Upheld',
        };
      default:
        return {
          bg: colors.surfaceSubtle,
          border: colors.border,
          text: colors.textMuted,
          label: appeal.status,
        };
    }
  };

  const badge = getStatusBadge();

  return (
    <TouchableOpacity
      onPress={() => onPress(appeal)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Appeal by @${appeal.username || 'user'}, ${appeal.status}`}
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
      {/* Top row: username, status chip, date */}
      <View style={styles.topRow}>
        <View style={styles.userRow}>
          <Ionicons name="person-circle-outline" size={20} color={colors.primary} />
          <Text
            numberOfLines={1}
            style={[
              styles.username,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.sm,
                marginLeft: 4,
              },
            ]}
          >
            @{appeal.username || 'user'}
          </Text>
        </View>

        <View style={styles.topRight}>
          <View
            style={[
              styles.statusChip,
              {
                backgroundColor: badge.bg,
                borderColor: badge.border,
                borderRadius: radius.full,
              },
            ]}
          >
            <Text
              style={{
                color: badge.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
              }}
            >
              {badge.label}
            </Text>
          </View>
          <Text
            style={[
              styles.dateText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginLeft: 6,
              },
            ]}
          >
            {formattedDate}
          </Text>
        </View>
      </View>

      {/* Action and reason info */}
      <View style={styles.actionInfoRow}>
        <View
          style={[
            styles.actionTag,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.sm,
              paddingHorizontal: 6,
              paddingVertical: 2,
            },
          ]}
        >
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              textTransform: 'uppercase',
            }}
          >
            {appeal.action} • {appeal.target_type}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.reasonText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginLeft: spacing.xs,
              flex: 1,
            },
          ]}
        >
          Reason: {appeal.reason}
        </Text>
      </View>

      {/* Saved copy of content (target_summary) */}
      {appeal.target_summary ? (
        <View
          style={[
            styles.snapshotBox,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.sm,
              padding: spacing.xs,
              marginTop: spacing.xs,
            },
          ]}
        >
          <Text
            numberOfLines={2}
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              fontStyle: 'italic',
            }}
          >
            &ldquo;{appeal.target_summary}&rdquo;
          </Text>
        </View>
      ) : null}

      {/* Appeal message */}
      <Text
        numberOfLines={3}
        style={[
          styles.messageText,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.regular,
            fontSize: typography.sizes.sm,
            lineHeight: typography.lineHeights.sm,
            marginTop: 8,
          },
        ]}
      >
        {appeal.message}
      </Text>
    </TouchableOpacity>
  );
});

export default function AdminAppealsScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { isAdmin, isLoading: isAuthLoading } = useIsAdmin();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open');
  const [selectedAppeal, setSelectedAppeal] = useState<AdminAppealItem | null>(null);
  const [showDetailSheet, setShowDetailSheet] = useState(false);

  const {
    appeals,
    isLoading,
    isRefetching,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useAdminAppeals(statusFilter);

  const handleRefresh = useRefreshHandler(refetch);

  const statusTabs: { label: string; value: StatusFilter }[] = [
    { label: strings.moderation.admin.openTab, value: 'open' },
    { label: strings.moderation.admin.upheldTab, value: 'upheld' },
    { label: strings.moderation.admin.overturnedTab, value: 'overturned' },
    { label: strings.moderation.admin.allTab, value: 'all' },
  ];

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/admin' as Href);
    }
  }, [router]);

  const handleSelectAppeal = useCallback((item: AdminAppealItem) => {
    setSelectedAppeal(item);
    setShowDetailSheet(true);
  }, []);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isAuthLoading) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdminHeader onBackPress={handleBack} title={strings.moderation.admin.appealsTitle} />
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </View>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader onBackPress={handleBack} title={strings.moderation.admin.appealsTitle} />
      <AdminOfflineBanner />

      {/* Segmented Control for Status */}
      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderRadius: radius.md,
            margin: spacing.md,
          },
        ]}
      >
        {statusTabs.map(tab => {
          const isSelected = statusFilter === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              onPress={() => setStatusFilter(tab.value)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={tab.label}
              style={[
                styles.tabButton,
                {
                  backgroundColor: isSelected ? colors.surface : 'transparent',
                  borderRadius: radius.sm,
                  borderColor: isSelected ? colors.border : 'transparent',
                  borderWidth: isSelected ? 1 : 0,
                },
              ]}
            >
              <Text
                style={{
                  color: isSelected ? colors.primary : colors.textMuted,
                  fontFamily: isSelected
                    ? typography.fontFamily.bold
                    : typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  textAlign: 'center',
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content Area */}
      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : isError ? (
        <View style={styles.centerBox}>
          <Ionicons color={colors.danger} name="alert-circle-outline" size={48} />
          <Text
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
              lineHeight: typography.lineHeights.base,
              marginTop: spacing.sm,
            }}
          >
            {strings.moderation.errors.generic}
          </Text>
          <Button
            onPress={() => refetch()}
            style={{ marginTop: spacing.md }}
            title={strings.common?.retry ?? 'Retry'}
            variant="secondary"
          />
        </View>
      ) : (
        <FlatList
          data={appeals}
          keyExtractor={item => item.appeal_id}
          renderItem={({ item }) => (
            <AppealListItem appeal={item} onPress={handleSelectAppeal} />
          )}
          contentContainerStyle={[styles.listContent, { paddingHorizontal: spacing.md }]}
          refreshControl={
            <RefreshControl
              onRefresh={handleRefresh}
              refreshing={isRefetching}
              tintColor={colors.primary}
            />
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons
                color={colors.textMuted}
                name="shield-checkmark-outline"
                size={48}
              />
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                  marginTop: spacing.sm,
                  textAlign: 'center',
                }}
              >
                {strings.moderation.admin.emptyAppeals}
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator color={colors.primary} size="small" />
              </View>
            ) : undefined
          }
        />
      )}

      {/* Appeal Detail Sheet */}
      <AppealDetailSheet
        visible={showDetailSheet}
        appeal={selectedAppeal}
        onClose={() => setShowDetailSheet(false)}
        onSuccess={() => refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 24,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  card: {
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  username: {
    flex: 1,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
  },
  dateText: {},
  actionInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  actionTag: {
    borderWidth: 1,
  },
  reasonText: {},
  snapshotBox: {
    borderWidth: 1,
  },
  messageText: {},
});
