import { Button, SegmentedControl, StatusChip } from '@/components';
import { PLACE_TYPE_LABELS, strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { useMyClaims } from '@/features/claims';
import { useMyRestriction } from '@/features/moderation';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { MyClaimItem, MyPlaceItem } from '@/types/database';
import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMyPlaces } from '../hooks';

type TabType = 'submitted' | 'claims';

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

export function MyPlacesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { data: profile } = useProfile();
  const isOwnerAccount = profile?.account_type === 'owner';
  const { colors, radius, spacing, typography } = useTheme();
  const { isRestricted, checkRestrictedAction } = useMyRestriction();

  const [activeTab, setActiveTab] = useState<TabType>('submitted');

  const handleAddPlace = () => {
    if (checkRestrictedAction()) return;
    router.push('/add-place' as Href);
  };

  const {
    places,
    isLoading: isPlacesLoading,
    isRefetching: isPlacesRefetching,
    refetch: refetchPlaces,
    hasNextPage: hasPlacesNextPage,
    fetchNextPage: fetchPlacesNextPage,
    isFetchingNextPage: isPlacesFetchingNextPage,
    isError: isPlacesError,
  } = useMyPlaces();

  const {
    claims,
    isLoading: isClaimsLoading,
    isRefetching: isClaimsRefetching,
    refetch: refetchClaims,
    hasNextPage: hasClaimsNextPage,
    fetchNextPage: fetchClaimsNextPage,
    isFetchingNextPage: isClaimsFetchingNextPage,
    isError: isClaimsError,
  } = useMyClaims();

  const handleRefreshPlaces = useRefreshHandler(refetchPlaces);
  const handleRefreshClaims = useRefreshHandler(refetchClaims);

  const currentUserId = session?.user?.id;

  const tabOptions = useMemo(
    () => [
      { value: 'submitted' as const, label: strings.myPlaces.tabs.submitted },
      { value: 'claims' as const, label: strings.myPlaces.tabs.claims },
    ],
    []
  );

  // Render Submitted Place Item
  const renderPlaceItem = ({ item }: { item: MyPlaceItem }) => {
    const isOwner = Boolean(currentUserId && item.owner_id === currentUserId);
    const dateStr = strings.myPlaces.submittedAt.replace(
      '{date}',
      formatDate(item.created_at)
    );

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.push(`/place/${item.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`Place ${item.name}, Status: ${item.status}`}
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
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <View style={styles.nameRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.itemName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.base,
                    flexShrink: 1,
                  },
                ]}
              >
                {item.name}
              </Text>
              {isOwner && (
                <View
                  style={[
                    styles.ownerBadge,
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
                      styles.ownerBadgeText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: 10,
                      },
                    ]}
                  >
                    {strings.myPlaces.ownerBadge}
                  </Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.itemType,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {PLACE_TYPE_LABELS[item.place_type] || item.place_type}
            </Text>
          </View>

          <StatusChip status={item.status} />
        </View>

        <View style={[styles.cardFooter, { marginTop: spacing.sm, alignItems: 'center' }]}>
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
            {dateStr}
          </Text>

          {isOwner && item.status === 'approved' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={(e) => {
                e.stopPropagation();
                router.push(`/owner/manage/${item.id}` as Href);
              }}
              accessibilityRole="button"
              accessibilityLabel={strings.myPlaces.manageButton}
              style={{
                backgroundColor: colors.primaryMuted,
                borderColor: colors.primary,
                borderWidth: 1,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Ionicons
                name="settings-outline"
                size={14}
                color={colors.primary}
                style={{ marginRight: 4 }}
              />
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.myPlaces.manageButton}
              </Text>
            </TouchableOpacity>
          ) : (
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Render Claim Item
  const renderClaimItem = ({ item }: { item: MyClaimItem }) => {
    const dateStr = strings.myPlaces.claimedAt.replace(
      '{date}',
      formatDate(item.created_at)
    );

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.push(`/place/${item.place_id}`)}
        accessibilityRole="button"
        accessibilityLabel={`Claim for ${item.place_name}, Status: ${item.status}`}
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
        <View style={styles.cardHeader}>
          <Text
            numberOfLines={1}
            style={[
              styles.itemName,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
                flex: 1,
                marginRight: spacing.sm,
              },
            ]}
          >
            {item.place_name}
          </Text>

          <StatusChip status={item.status} />
        </View>

        {item.note ? (
          <Text
            numberOfLines={2}
            style={[
              styles.claimNote,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginTop: spacing.xs,
              },
            ]}
          >
            {item.note}
          </Text>
        ) : null}

        <View style={[styles.cardFooter, { marginTop: spacing.sm }]}>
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
            {dateStr}
          </Text>

          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View
        style={[
          styles.headerBar,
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
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.myPlaces.title}
        </Text>

        {isOwnerAccount ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleAddPlace}
            accessibilityRole="button"
            accessibilityLabel={strings.myPlaces.addPlaceButton}
            style={[styles.addBtn, { opacity: isRestricted ? 0.4 : 1 }]}
          >
            <Ionicons name="add" size={26} color={colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 26 }} />
        )}
      </View>

      {/* Segmented Control */}
      <View
        style={[
          styles.segmentedWrapper,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
          },
        ]}
      >
        <SegmentedControl
          options={tabOptions}
          selected={activeTab}
          onChange={setActiveTab}
        />
      </View>

      {/* Main Tab Lists */}
      {activeTab === 'submitted' ? (
        <FlatList
          data={places}
          keyExtractor={item => item.id}
          renderItem={renderPlaceItem}
          contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
          refreshControl={
            <RefreshControl
              refreshing={isPlacesRefetching}
              onRefresh={handleRefreshPlaces}
              tintColor={colors.primary}
            />
          }
          onEndReached={() => {
            if (hasPlacesNextPage && !isPlacesFetchingNextPage) {
              fetchPlacesNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            isPlacesLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : isPlacesError ? (
              <View style={styles.centerBox}>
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
                  {strings.myPlaces.errorLoading}
                </Text>
                <Button
                  title={strings.myPlaces.retry}
                  onPress={() => refetchPlaces()}
                  variant="outline"
                  style={{ marginTop: spacing.md }}
                />
              </View>
            ) : (
              <View style={styles.centerBox}>
                <Ionicons
                  name="restaurant-outline"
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
                      fontSize: typography.sizes.lg,
                      marginBottom: spacing.xs,
                    },
                  ]}
                >
                  {strings.myPlaces.emptySubmittedTitle}
                </Text>
                <Text
                  style={[
                    styles.emptySubtitle,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.sm,
                      textAlign: 'center',
                      marginBottom: spacing.lg,
                    },
                  ]}
                >
                  {strings.myPlaces.emptySubmittedSubtitle}
                </Text>
                {isOwnerAccount && (
                  <Button
                    title={strings.myPlaces.addPlaceButton}
                    onPress={handleAddPlace}
                    variant="primary"
                  />
                )}
              </View>
            )
          }
          ListFooterComponent={
            isPlacesFetchingNextPage ? (
              <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : undefined
          }
        />
      ) : (
        <FlatList
          data={claims}
          keyExtractor={item => item.id}
          renderItem={renderClaimItem}
          contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
          refreshControl={
            <RefreshControl
              refreshing={isClaimsRefetching}
              onRefresh={handleRefreshClaims}
              tintColor={colors.primary}
            />
          }
          onEndReached={() => {
            if (hasClaimsNextPage && !isClaimsFetchingNextPage) {
              fetchClaimsNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            isClaimsLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : isClaimsError ? (
              <View style={styles.centerBox}>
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
                  {strings.myPlaces.errorLoading}
                </Text>
                <Button
                  title={strings.myPlaces.retry}
                  onPress={() => refetchClaims()}
                  variant="outline"
                  style={{ marginTop: spacing.md }}
                />
              </View>
            ) : (
              <View style={styles.centerBox}>
                <Ionicons
                  name="shield-outline"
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
                      fontSize: typography.sizes.lg,
                      marginBottom: spacing.xs,
                    },
                  ]}
                >
                  {strings.myPlaces.emptyClaimsTitle}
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
                  {strings.myPlaces.emptyClaimsSubtitle}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            isClaimsFetchingNextPage ? (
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
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 4,
  },
  addBtn: {
    padding: 4,
  },
  headerTitle: {},
  segmentedWrapper: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listContent: {
    paddingBottom: 32,
  },
  itemCard: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemName: {},
  ownerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  ownerBadgeText: {},
  itemType: {},
  claimNote: {},
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemDate: {},
  centerBox: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptySubtitle: {},
});
