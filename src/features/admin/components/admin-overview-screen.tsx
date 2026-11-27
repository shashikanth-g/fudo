import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useAdminOpenAppealCount } from '@/features/moderation';
import { useAdminOpenReportCount } from '@/features/reports';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { useAdminNewSuggestionsCount, useAdminOverview } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { StatCard } from './stat-card';

export function AdminOverviewScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const {
    data: stats,
    isLoading,
    isRefetching,
    refetch,
    isError,
  } = useAdminOverview();

  const handleRefresh = useRefreshHandler(refetch);

  const { data: newSuggestionsCount } = useAdminNewSuggestionsCount();
  const { data: openReportsCount } = useAdminOpenReportCount();
  const { data: openAppealsCount } = useAdminOpenAppealCount();

  const navItems = [
    {
      title: strings.reports.admin.title,
      icon: 'flag-outline' as const,
      route: '/admin/reports' as Href,
      badge: openReportsCount,
    },
    {
      title: strings.moderation.admin.appealsNav,
      icon: 'shield-checkmark-outline' as const,
      route: '/admin/appeals' as Href,
      badge: openAppealsCount,
    },
    {
      title: strings.admin.overview.navPendingPlaces,
      icon: 'time-outline' as const,
      route: '/admin/pending-places' as Href,
      badge: stats?.pending_places,
    },
    {
      title: strings.admin.overview.navClaims,
      icon: 'shield-outline' as const,
      route: '/admin/claims' as Href,
      badge: stats?.pending_claims,
    },
    {
      title: strings.admin.suggestions.title,
      icon: 'bulb-outline' as const,
      route: '/admin/suggestions' as Href,
      badge: newSuggestionsCount,
    },
    {
      title: strings.admin.overview.navPlaces,
      icon: 'business-outline' as const,
      route: '/admin/places' as Href,
    },
    {
      title: strings.admin.overview.navOwners,
      icon: 'people-outline' as const,
      route: '/admin/owners' as Href,
    },
    {
      title: strings.admin.overview.navActivity,
      icon: 'list-outline' as const,
      route: '/admin/activity' as Href,
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader
        title={strings.admin.overview.title}
        onBackPress={() => router.replace('/(tabs)/profile' as Href)}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { padding: spacing.md }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        <AdminOfflineBanner />

        {isLoading ? (
          <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text
              style={[
                styles.loadingText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  marginTop: spacing.md,
                },
              ]}
            >
              {strings.common.loading}
            </Text>
          </View>
        ) : isError || !stats ? (
          <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
            <Ionicons
              name="alert-circle-outline"
              size={48}
              color={colors.danger}
              style={{ marginBottom: spacing.sm }}
            />
            <Text
              style={[
                styles.errorTitle,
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
          <>
            {/* 2-Column Stats Grid */}
            <View style={styles.grid}>
              <View style={[styles.gridRow, { marginBottom: spacing.sm }]}>
                <StatCard
                  label={strings.admin.overview.pendingPlaces}
                  value={stats.pending_places}
                  iconName="time-outline"
                  isPendingHighlight
                  onPress={() => router.push('/admin/pending-places' as Href)}
                />
                <View style={{ width: spacing.sm }} />
                <StatCard
                  label={strings.admin.overview.pendingClaims}
                  value={stats.pending_claims}
                  iconName="shield-outline"
                  isPendingHighlight
                  onPress={() => router.push('/admin/claims' as Href)}
                />
              </View>

              <View style={[styles.gridRow, { marginBottom: spacing.sm }]}>
                <StatCard
                  label={strings.admin.overview.approvedPlaces}
                  value={stats.approved_places}
                  iconName="checkmark-circle-outline"
                  onPress={() => router.push('/admin/places' as Href)}
                />
                <View style={{ width: spacing.sm }} />
                <StatCard
                  label={strings.admin.overview.totalUsers}
                  value={stats.total_users}
                  iconName="person-outline"
                />
              </View>

              <View style={[styles.gridRow, { marginBottom: spacing.sm }]}>
                <StatCard
                  label={strings.admin.overview.ownerAccounts}
                  value={stats.owner_accounts}
                  iconName="storefront-outline"
                  onPress={() => router.push('/admin/owners' as Href)}
                />
                <View style={{ width: spacing.sm }} />
                <StatCard
                  label={strings.admin.overview.verifiedOwners}
                  value={stats.verified_owners}
                  iconName="ribbon-outline"
                  onPress={() => router.push('/admin/owners' as Href)}
                />
              </View>

              <View style={styles.gridRow}>
                <StatCard
                  label={strings.admin.overview.totalReviews}
                  value={stats.total_reviews}
                  iconName="chatbubbles-outline"
                />
                <View style={{ width: spacing.sm }} />
                <StatCard
                  label={strings.admin.overview.reviewsLast7Days}
                  value={stats.reviews_last_7_days}
                  iconName="trending-up-outline"
                />
              </View>
            </View>

            {/* Quick Navigation Section */}
            <Text
              style={[
                styles.sectionHeading,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                  marginTop: spacing.lg,
                  marginBottom: spacing.sm,
                },
              ]}
            >
              {strings.admin.overview.actionsTitle}
            </Text>

            <View
              style={[
                styles.menuCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              {navItems.map((item, index) => {
                const isLast = index === navItems.length - 1;
                return (
                  <View key={item.title}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => router.push(item.route)}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      style={[
                        styles.navRow,
                        {
                          paddingVertical: spacing.md,
                          paddingHorizontal: spacing.md,
                        },
                      ]}
                    >
                      <View style={styles.navLeft}>
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.primary}
                          style={{ marginRight: spacing.sm }}
                        />
                        <Text
                          style={[
                            styles.navTitle,
                            {
                              color: colors.text,
                              fontFamily: typography.fontFamily.medium,
                              fontSize: typography.sizes.base,
                            },
                          ]}
                        >
                          {item.title}
                        </Text>
                      </View>

                      <View style={styles.navRight}>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <View
                            style={[
                              styles.counterBadge,
                              {
                                backgroundColor: colors.primary,
                                borderRadius: radius.full,
                                paddingHorizontal: spacing.xs + 3,
                                paddingVertical: 1,
                                marginRight: spacing.xs,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.counterText,
                                {
                                  color: '#FFFFFF',
                                  fontFamily: typography.fontFamily.bold,
                                  fontSize: typography.sizes.xs,
                                },
                              ]}
                            >
                              {item.badge}
                            </Text>
                          </View>
                        )}
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={colors.textMuted}
                        />
                      </View>
                    </TouchableOpacity>

                    {!isLast && (
                      <View
                        style={[
                          styles.divider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {},
  errorTitle: {},
  grid: {
    width: '100%',
  },
  gridRow: {
    flexDirection: 'row',
    width: '100%',
  },
  sectionHeading: {},
  menuCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  navTitle: {},
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  counterBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: {},
  divider: {
    height: 1,
  },
});
