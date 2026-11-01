import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminListActionsResult } from '@/types/database';
import { useAdminActions } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';

function formatDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return (
      d.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }) +
      ' ' +
      d.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  } catch {
    return isoString;
  }
}

function formatActionLabel(rawAction: string): {
  label: string;
  iconName: keyof typeof Ionicons.glyphMap;
  colorType: 'success' | 'danger' | 'primary';
} {
  switch (rawAction) {
    case 'place_approve':
      return {
        label: 'Place Approved',
        iconName: 'checkmark-circle',
        colorType: 'success',
      };
    case 'place_reject':
      return {
        label: 'Place Rejected',
        iconName: 'close-circle',
        colorType: 'danger',
      };
    case 'place_reopen':
      return {
        label: 'Place Reopened',
        iconName: 'refresh-circle',
        colorType: 'primary',
      };
    case 'claim_approve':
      return {
        label: 'Claim Approved',
        iconName: 'shield-checkmark',
        colorType: 'success',
      };
    case 'claim_reject':
      return {
        label: 'Claim Rejected',
        iconName: 'shield',
        colorType: 'danger',
      };
    case 'profile_verify':
      return {
        label: 'Owner Verified',
        iconName: 'ribbon',
        colorType: 'success',
      };
    case 'profile_unverify':
      return {
        label: 'Verification Removed',
        iconName: 'ribbon-outline',
        colorType: 'danger',
      };
    default:
      return {
        label: rawAction.replace('_', ' ').toUpperCase(),
        iconName: 'information-circle',
        colorType: 'primary',
      };
  }
}

export function AdminActivityScreen() {
  const { colors, radius, spacing, typography } = useTheme();

  const {
    actions,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminActions();

  const handleRefresh = useRefreshHandler(refetch);

  const renderItem = ({ item }: { item: AdminListActionsResult }) => {
    const actionInfo = formatActionLabel(item.action);
    const dateStr = formatDateTime(item.created_at);

    const badgeColor =
      actionInfo.colorType === 'success'
        ? colors.success
        : actionInfo.colorType === 'danger'
        ? colors.danger
        : colors.primary;

    const byLine = strings.admin.activity.byAdmin.replace(
      '{username}',
      item.admin_username
    );

    const targetLine = strings.admin.activity.target.replace(
      '{type}',
      item.target_type
    );

    return (
      <View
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
          <View style={styles.actionBadgeRow}>
            <Ionicons
              name={actionInfo.iconName}
              size={18}
              color={badgeColor}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.actionLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {actionInfo.label}
            </Text>
          </View>

          <Text
            style={[
              styles.dateText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {dateStr}
          </Text>
        </View>

        <View style={[styles.metaRow, { marginTop: spacing.xs }]}>
          <Text
            style={[
              styles.byAdmin,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {byLine}
          </Text>

          <Text
            style={[
              styles.targetText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {targetLine}
          </Text>
        </View>

        {item.note && (
          <View
            style={[
              styles.noteBox,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.sm,
                padding: spacing.xs + 2,
                marginTop: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.noteText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.admin.activity.note.replace('{note}', item.note)}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={strings.admin.activity.title} />

      <FlatList
        data={actions}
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
                name="list-outline"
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
                {strings.admin.activity.emptyTitle}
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
                {strings.admin.activity.emptySubtitle}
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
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
  actionBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionLabel: {},
  dateText: {},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  byAdmin: {},
  targetText: {},
  noteBox: {
    borderWidth: 1,
  },
  noteText: {},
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
});
