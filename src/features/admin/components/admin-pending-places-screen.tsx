import React from 'react';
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
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { PLACE_TYPE_LABELS, strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminListPendingPlacesResult } from '@/types/database';
import { useAdminPendingPlaces } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function AdminPendingPlacesScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const {
    places,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminPendingPlaces();

  const handleRefresh = useRefreshHandler(refetch);

  const renderItem = ({ item }: { item: AdminListPendingPlacesResult }) => {
    const roleStr =
      item.submitter_account_type === 'owner'
        ? strings.profile.accountTypes.owner
        : strings.profile.accountTypes.user;

    const byLine = strings.admin.pendingPlaces.bySubmitter
      .replace('{username}', item.submitter_username || 'unknown')
      .replace('{role}', roleStr);

    const dateStr = strings.admin.pendingPlaces.submittedDate.replace(
      '{date}',
      formatDate(item.created_at)
    );

    const dupCount = item.possible_duplicates ?? 0;
    const dupBadgeLabel =
      dupCount === 1
        ? strings.admin.pendingPlaces.possibleDuplicatesSingle
        : strings.admin.pendingPlaces.possibleDuplicatesPlural.replace(
            '{count}',
            String(dupCount)
          );

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.push(`/admin/place-review/${item.id}` as Href)}
        accessibilityRole="button"
        accessibilityLabel={`Review place ${item.name}`}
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
          {item.cover_url ? (
            <Image
              source={{ uri: item.cover_url }}
              style={[
                styles.coverThumb,
                {
                  borderRadius: radius.sm,
                  backgroundColor: colors.surfaceSubtle,
                  marginRight: spacing.sm,
                },
              ]}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.coverThumb,
                styles.coverPlaceholder,
                {
                  borderRadius: radius.sm,
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  marginRight: spacing.sm,
                },
              ]}
            >
              <Ionicons
                name="image-outline"
                size={22}
                color={colors.textMuted}
              />
            </View>
          )}

          <View style={styles.headerInfo}>
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {item.name}
            </Text>

            <Text
              style={[
                styles.placeType,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {PLACE_TYPE_LABELS[item.place_type] || item.place_type}
            </Text>

            {item.address && (
              <Text
                numberOfLines={1}
                style={[
                  styles.address,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  },
                ]}
              >
                {item.address}
              </Text>
            )}
          </View>
        </View>

        <View
          style={[
            styles.metaRow,
            {
              borderTopColor: colors.border,
              paddingTop: spacing.sm,
              marginTop: spacing.sm,
            },
          ]}
        >
          <View style={styles.metaLeft}>
            <Text
              numberOfLines={1}
              style={[
                styles.byLine,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {byLine}
            </Text>

            <Text
              style={[
                styles.dateText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {dateStr}
            </Text>
          </View>

          {dupCount > 0 ? (
            <View
              style={[
                styles.dupBadge,
                {
                  backgroundColor: colors.danger,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.xs + 3,
                  paddingVertical: 2,
                },
              ]}
            >
              <Ionicons
                name="alert-circle"
                size={11}
                color="#FFFFFF"
                style={{ marginRight: 2 }}
              />
              <Text
                style={[
                  styles.dupBadgeText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.bold,
                    fontSize: 10,
                  },
                ]}
              >
                {dupBadgeLabel}
              </Text>
            </View>
          ) : (
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={strings.admin.pendingPlaces.title} />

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
                name="checkmark-done-circle-outline"
                size={48}
                color={colors.success}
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
                {strings.admin.pendingPlaces.emptyTitle}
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
                {strings.admin.pendingPlaces.emptySubtitle}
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
  },
  coverThumb: {
    width: 68,
    height: 68,
  },
  coverPlaceholder: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  placeName: {},
  placeType: {},
  address: {},
  metaRow: {
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLeft: {
    flex: 1,
    marginRight: 8,
  },
  byLine: {},
  dateText: {},
  dupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dupBadgeText: {
    letterSpacing: 0.3,
  },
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
