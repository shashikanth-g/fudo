import React, { memo, useCallback, useMemo, useState } from 'react';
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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useOnlineStatus } from '@/features/map/hooks';
import { useShare } from '@/features/share';
import { useTheme } from '@/theme';
import { usePlaceInsights } from '../hooks';
import {
  InsightsPeriod,
  PlaceInsightSummaryMetric,
  PlaceInsightsSummaryRow,
} from '../types';
import { mapInsightsError } from '../utils';
import { BarChart } from './bar-chart';
import { HoursChart } from './hours-chart';
import { InsightCard } from './insight-card';
import { PeriodSwitch } from './period-switch';
import { TopPostRow } from './top-post-row';

interface PlaceInsightsTabProps {
  placeId: string;
  placeName: string;
}

interface MetricCardConfig {
  key: PlaceInsightSummaryMetric;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const SUMMARY_METRICS_ORDER: MetricCardConfig[] = [
  { key: 'views', label: strings.owner.insights.metrics.views, icon: 'eye-outline' },
  { key: 'unique_viewers', label: strings.owner.insights.metrics.unique_viewers, icon: 'people-outline' },
  { key: 'directions', label: strings.owner.insights.metrics.directions, icon: 'navigate-outline' },
  { key: 'saves', label: strings.owner.insights.metrics.saves, icon: 'bookmark-outline' },
  { key: 'yums', label: strings.owner.insights.metrics.yums, icon: 'flame-outline' },
  { key: 'comments', label: strings.owner.insights.metrics.comments, icon: 'chatbubble-outline' },
  { key: 'reviews', label: strings.owner.insights.metrics.reviews, icon: 'star-outline' },
  { key: 'shares', label: strings.owner.insights.metrics.shares, icon: 'share-social-outline' },
  { key: 'story_views', label: strings.owner.insights.metrics.story_views, icon: 'play-circle-outline' },
  { key: 'posts', label: strings.owner.insights.metrics.posts, icon: 'images-outline' },
];

export const PlaceInsightsTab = memo(function PlaceInsightsTab({
  placeId,
  placeName,
}: PlaceInsightsTabProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const isOnline = useOnlineStatus();
  const { sharePlace } = useShare();

  const [period, setPeriod] = useState<InsightsPeriod>(7);

  const {
    insights,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = usePlaceInsights(placeId, period);

  const handleRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  // Map summary rows into lookup object
  const summaryLookup = useMemo(() => {
    const map = new Map<string, PlaceInsightsSummaryRow>();
    if (insights?.summary) {
      for (const row of insights.summary) {
        map.set(row.metric, row);
      }
    }
    return map;
  }, [insights?.summary]);

  // Determine if all values across summary are 0
  const isAllZeroActivity = useMemo(() => {
    if (!insights?.summary || insights.summary.length === 0) return false;
    return insights.summary.every(row => (row.current_value || 0) === 0);
  }, [insights?.summary]);

  const errorMessage = useMemo(() => {
    return error ? mapInsightsError(error) : null;
  }, [error]);

  const isForbiddenNonOwner = useMemo(() => {
    if (!error) return false;
    const msg = error instanceof Error ? error.message : String(error);
    return msg.includes('Only the place owner can see insights') || msg.includes('42501');
  }, [error]);

  // Loading skeleton state
  if (isLoading && !insights) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background, padding: spacing.lg }]}>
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
          {strings.owner.insights.errors.generic ? 'Loading insights...' : 'Loading insights...'}
        </Text>
      </View>
    );
  }

  // Non-owner Forbidden Error State
  if (isForbiddenNonOwner) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background, padding: spacing.xl }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={48} color={colors.danger} />
        <Text
          style={[
            styles.errorTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
              marginTop: spacing.md,
              textAlign: 'center',
            },
          ]}
        >
          {strings.owner.insights.errors.onlyOwner}
        </Text>
      </View>
    );
  }

  // Generic Error State with Retry
  if (isError && !insights) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background, padding: spacing.xl }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.danger} />
        <Text
          style={[
            styles.errorTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
              marginTop: spacing.md,
              textAlign: 'center',
            },
          ]}
        >
          {errorMessage || strings.owner.insights.errors.generic}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => refetch()}
          style={[
            styles.retryButton,
            {
              backgroundColor: colors.primary,
              borderRadius: radius.md,
              paddingHorizontal: spacing.xl,
              paddingVertical: spacing.sm + 2,
              marginTop: spacing.lg,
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
    );
  }

  // Pair up metrics for 2-column grid
  const metricPairs: [MetricCardConfig, MetricCardConfig][] = [];
  for (let i = 0; i < SUMMARY_METRICS_ORDER.length; i += 2) {
    metricPairs.push([SUMMARY_METRICS_ORDER[i], SUMMARY_METRICS_ORDER[i + 1]]);
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, { padding: spacing.lg, paddingBottom: spacing.xxl * 2 }]}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Offline banner */}
      {!isOnline && (
        <View
          style={[
            styles.offlineBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.sm,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={16}
            color={colors.textMuted}
            style={{ marginRight: spacing.xs }}
          />
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              flex: 1,
            }}
          >
            {strings.owner.insights.errors.offline}
          </Text>
        </View>
      )}

      {/* Period Switch */}
      <View style={{ marginBottom: spacing.lg }}>
        <PeriodSwitch period={period} onChangePeriod={setPeriod} />
      </View>

      {/* Summary 10-Card Grid (2 per row) */}
      <View style={[styles.gridContainer, { gap: spacing.sm, marginBottom: spacing.lg }]}>
        {metricPairs.map(([m1, m2]) => {
          const row1 = summaryLookup.get(m1.key);
          const row2 = summaryLookup.get(m2.key);

          return (
            <View key={`${m1.key}-${m2.key}`} style={[styles.gridRow, { gap: spacing.sm }]}>
              <InsightCard
                icon={m1.icon}
                label={m1.label}
                currentValue={row1?.current_value ?? 0}
                previousValue={row1?.previous_value ?? 0}
              />
              <InsightCard
                icon={m2.icon}
                label={m2.label}
                currentValue={row2?.current_value ?? 0}
                previousValue={row2?.previous_value ?? 0}
              />
            </View>
          );
        })}
      </View>

      {/* Empty State Banner (if all metrics are 0) */}
      {isAllZeroActivity && (
        <View
          style={[
            styles.emptyCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.lg,
              marginBottom: spacing.lg,
              alignItems: 'center',
            },
          ]}
        >
          <MaterialCommunityIcons
            name="chart-timeline-variant-shimmer"
            size={36}
            color={colors.primary}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.emptyTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                textAlign: 'center',
              },
            ]}
          >
            {strings.owner.insights.emptyState.title}
          </Text>
          <Text
            style={[
              styles.emptySubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                marginTop: spacing.xs,
                marginBottom: spacing.md,
                lineHeight: 20,
              },
            ]}
          >
            {strings.owner.insights.emptyState.subtitle}
          </Text>
          <View style={[styles.emptyButtonsRow, { gap: spacing.sm }]}>
            <View style={{ flex: 1 }}>
              <Button
                title={strings.owner.insights.emptyState.postSpecialButton}
                onPress={() => router.push(`/story/create?placeId=${placeId}` as Href)}
                variant="primary"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={strings.owner.insights.emptyState.sharePlaceButton}
                onPress={() => void sharePlace({ id: placeId, name: placeName })}
                variant="outline"
              />
            </View>
          </View>
        </View>
      )}

      {/* Views Per Day Bar Chart */}
      <View style={{ marginBottom: spacing.lg }}>
        <BarChart daily={insights?.daily ?? []} periodDays={period} />
      </View>

      {/* Busiest Hours Chart */}
      <View style={{ marginBottom: spacing.lg }}>
        <HoursChart hours={insights?.hours ?? []} />
      </View>

      {/* Top Posts About Your Place */}
      <View
        style={[
          styles.topPostsSection,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.lg,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.sm,
              marginBottom: spacing.sm,
            },
          ]}
        >
          {strings.owner.insights.topPosts.title}
        </Text>

        {(!insights?.topPosts || insights.topPosts.length === 0) ? (
          <Text
            style={[
              styles.emptyPostsText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                paddingVertical: spacing.md,
                textAlign: 'center',
              },
            ]}
          >
            {strings.owner.insights.topPosts.empty}
          </Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {insights.topPosts.map(post => (
              <TopPostRow key={post.post_id} post={post} />
            ))}
          </View>
        )}
      </View>

      {/* Muted Footer Disclaimer */}
      <Text
        style={[
          styles.footerText,
          {
            color: colors.textMuted,
            fontFamily: typography.fontFamily.regular,
            fontSize: typography.sizes.xs - 1,
            lineHeight: 18,
            textAlign: 'center',
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        {strings.owner.insights.footer}
      </Text>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
  },
  loadingText: {},
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
  },
  errorTitle: {
    maxWidth: 280,
  },
  retryButton: {},
  retryText: {},
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  gridContainer: {
    width: '100%',
  },
  gridRow: {
    flexDirection: 'row',
    width: '100%',
  },
  emptyCard: {
    borderWidth: 1,
    width: '100%',
  },
  emptyTitle: {},
  emptySubtitle: {},
  emptyButtonsRow: {
    flexDirection: 'row',
    width: '100%',
  },
  topPostsSection: {
    borderWidth: 1,
    width: '100%',
  },
  sectionTitle: {},
  emptyPostsText: {},
  footerText: {},
});
