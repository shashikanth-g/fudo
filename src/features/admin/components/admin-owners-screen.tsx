import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button } from '@/components';
import { strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminListOwnersResult } from '@/types/database';
import { useAdminOwners, useAdminSetVerified } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { confirmAdminAction } from './confirm-dialog';
import { ReasonSheet } from './reason-sheet';

export function AdminOwnersScreen() {
  const { colors, radius, spacing, typography } = useTheme();

  const [unverifyOwner, setUnverifyOwner] =
    useState<AdminListOwnersResult | null>(null);

  const {
    owners,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminOwners();

  const handleRefresh = useRefreshHandler(refetch);

  const setVerifiedMutation = useAdminSetVerified();

  const handleToggleVerified = (owner: AdminListOwnersResult) => {
    if (setVerifiedMutation.isPending) return;

    if (owner.is_verified) {
      // Removing verification requires a reason (>= 3 chars)
      setUnverifyOwner(owner);
    } else {
      // Verifying
      confirmAdminAction({
        title: strings.admin.owners.verifyConfirmTitle,
        message: strings.admin.owners.verifyConfirmMessage.replace(
          '{username}',
          owner.username
        ),
        confirmLabel: strings.admin.owners.verifyAction,
        onConfirm: async () => {
          try {
            await setVerifiedMutation.mutateAsync({
              p_profile_id: owner.id,
              p_verified: true,
            });
          } catch (err: unknown) {
            const msg =
              err instanceof Error ? err.message : strings.admin.errors.generic;
            Alert.alert(strings.common.error, msg);
          }
        },
      });
    }
  };

  const handleUnverifyConfirm = (reason: string) => {
    if (!unverifyOwner || setVerifiedMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.owners.unverifyConfirmTitle,
      message: strings.admin.owners.unverifyConfirmMessage,
      confirmLabel: strings.admin.owners.unverifyAction,
      isDestructive: true,
      onConfirm: async () => {
        try {
          await setVerifiedMutation.mutateAsync({
            p_profile_id: unverifyOwner.id,
            p_verified: false,
            p_reason: reason,
          });
          setUnverifyOwner(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const renderItem = ({ item }: { item: AdminListOwnersResult }) => {
    const placesCount = item.owned_places_count ?? 0;
    const placesText =
      placesCount === 1
        ? strings.admin.owners.ownedPlacesCount.replace('{count}', '1')
        : strings.admin.owners.ownedPlacesCountPlural.replace(
            '{count}',
            String(placesCount)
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
          <Avatar
            name={item.display_name || item.username}
            size="md"
            style={{ marginRight: spacing.sm }}
          />
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <View style={styles.nameRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.displayName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                    flexShrink: 1,
                  },
                ]}
              >
                {item.display_name || item.username}
              </Text>

              {item.is_verified && (
                <View
                  style={[
                    styles.verifiedBadge,
                    {
                      backgroundColor: colors.primaryMuted,
                      borderColor: colors.primary,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.xs + 2,
                      paddingVertical: 1,
                      marginLeft: spacing.xs,
                    },
                  ]}
                >
                  <Ionicons
                    name="shield-checkmark"
                    size={11}
                    color={colors.primary}
                    style={{ marginRight: 2 }}
                  />
                  <Text
                    style={[
                      styles.verifiedBadgeText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: 10,
                      },
                    ]}
                  >
                    {strings.admin.owners.verifiedBadge}
                  </Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.username,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              @{item.username}
            </Text>

            <View style={[styles.placesRow, { marginTop: spacing.xs }]}>
              <Ionicons
                name="storefront-outline"
                size={13}
                color={colors.textMuted}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.placesText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {placesText}
              </Text>
            </View>
          </View>

          {/* Verification Action Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => handleToggleVerified(item)}
            disabled={setVerifiedMutation.isPending}
            accessibilityRole="button"
            accessibilityLabel={
              item.is_verified
                ? strings.admin.owners.unverifyAction
                : strings.admin.owners.verifyAction
            }
            style={[
              styles.actionBtn,
              {
                backgroundColor: item.is_verified
                  ? colors.surfaceSubtle
                  : colors.primary,
                borderColor: item.is_verified ? colors.border : colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: 6,
              },
            ]}
          >
            <Ionicons
              name={
                item.is_verified
                  ? 'close-circle-outline'
                  : 'shield-checkmark-outline'
              }
              size={14}
              color={item.is_verified ? colors.danger : '#FFFFFF'}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.actionBtnText,
                {
                  color: item.is_verified ? colors.danger : '#FFFFFF',
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {item.is_verified
                ? strings.admin.owners.unverifyAction
                : strings.admin.owners.verifyAction}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={strings.admin.owners.title} />

      <FlatList
        data={owners}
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
                name="people-outline"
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
                {strings.admin.owners.emptyTitle}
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
                {strings.admin.owners.emptySubtitle}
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

      {/* Unverify Reason Sheet */}
      <ReasonSheet
        visible={Boolean(unverifyOwner)}
        title={strings.admin.owners.unverifyConfirmTitle}
        subtitle={strings.admin.owners.unverifyConfirmMessage}
        placeholder={strings.admin.owners.unverifyReasonPlaceholder}
        submitLabel={strings.admin.owners.unverifyAction}
        isLoading={setVerifiedMutation.isPending}
        onClose={() => setUnverifyOwner(null)}
        onSubmit={handleUnverifyConfirm}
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  displayName: {},
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  verifiedBadgeText: {
    letterSpacing: 0.3,
  },
  username: {},
  placesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placesText: {},
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  actionBtnText: {},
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
