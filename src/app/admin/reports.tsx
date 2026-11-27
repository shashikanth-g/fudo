import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { AdminHeader, AdminOfflineBanner } from '@/features/admin';
import {
  AdminReportItem,
  ReportListItem,
  ReportStatus,
  ReportTargetType,
  useAdminReports,
} from '@/features/reports';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';

type StatusFilter = ReportStatus | 'all';

interface TypeFilterOption {
  label: string;
  value: ReportTargetType | null;
}

export default function AdminReportsScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('open');
  const [typeFilter, setTypeFilter] = useState<ReportTargetType | null>(null);

  const {
    reports,
    isLoading,
    isRefetching,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useAdminReports(statusFilter, typeFilter);

  const handleRefresh = useRefreshHandler(refetch);

  const statusTabs: { label: string; value: StatusFilter }[] = [
    { label: strings.reports.admin.openTab, value: 'open' },
    { label: strings.reports.admin.reviewingTab, value: 'reviewing' },
    { label: strings.reports.admin.actionedTab, value: 'actioned' },
    { label: strings.reports.admin.dismissedTab, value: 'dismissed' },
    { label: strings.reports.admin.allTab, value: 'all' },
  ];

  const typeFilterOptions: TypeFilterOption[] = [
    { label: strings.reports.admin.allTypes, value: null },
    { label: strings.reports.admin.posts, value: 'post' },
    { label: strings.reports.admin.comments, value: 'comment' },
    { label: strings.reports.admin.stories, value: 'story' },
    { label: strings.reports.admin.places, value: 'place' },
    { label: strings.reports.admin.reviews, value: 'review' },
    { label: strings.reports.admin.messages, value: 'message' },
    { label: strings.reports.admin.profiles, value: 'profile' },
  ];

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/admin' as Href);
    }
  }, [router]);

  const handleSelectReport = useCallback(
    (report: AdminReportItem) => {
      router.push(`/admin/report/${report.report_id}` as Href);
    },
    [router]
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader
        onBackPress={handleBack}
        title={strings.reports.admin.title}
      />
      <AdminOfflineBanner />

      {/* Segmented Control for Status */}
      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            marginHorizontal: spacing.md,
            marginTop: spacing.sm,
            borderRadius: radius.md,
          },
        ]}
      >
        {statusTabs.map(tab => {
          const isActive = statusFilter === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              activeOpacity={0.7}
              onPress={() => setStatusFilter(tab.value)}
              style={[
                styles.segmentTab,
                isActive && {
                  backgroundColor: colors.surface,
                  borderRadius: radius.sm,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.1,
                  shadowRadius: 2,
                  elevation: 1,
                },
              ]}
            >
              <Text
                style={{
                  color: isActive ? colors.text : colors.textMuted,
                  fontFamily: isActive
                    ? typography.fontFamily.semiBold
                    : typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Type Filter Chips (Horizontal Scroll) */}
      <View style={{ height: 44, marginTop: spacing.xs, marginBottom: spacing.xs }}>
        <ScrollView
          contentContainerStyle={[styles.chipScroll, { paddingHorizontal: spacing.md }]}
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
        >
          {typeFilterOptions.map(option => {
            const isSelected = typeFilter === option.value;
            return (
              <TouchableOpacity
                key={option.label}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                activeOpacity={0.7}
                onPress={() => setTypeFilter(option.value)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderRadius: radius.full,
                    marginRight: spacing.xs,
                  },
                ]}
              >
                <Text
                  style={{
                    color: isSelected ? '#FFFFFF' : colors.text,
                    fontFamily: isSelected
                      ? typography.fontFamily.semiBold
                      : typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    lineHeight: typography.lineHeights.xs,
                  }}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Reports List */}
      <FlatList
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
        ]}
        data={reports}
        keyExtractor={item => item.report_id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={colors.primary} size="large" />
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                  marginTop: spacing.md,
                }}
              >
                {strings.common?.loading ?? 'Loading...'}
              </Text>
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
                  textAlign: 'center',
                }}
              >
                {strings.reports.errors.generic}
              </Text>
              <Button
                onPress={() => refetch()}
                style={{ marginTop: spacing.md }}
                title={strings.common?.retry ?? 'Retry'}
                variant="secondary"
              />
            </View>
          ) : (
            <View style={styles.centerBox}>
              <Ionicons color={colors.textMuted} name="shield-checkmark-outline" size={48} />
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
                {strings.reports.admin.emptyList}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={{ paddingVertical: spacing.md }}>
              <ActivityIndicator color={colors.primary} size="small" />
            </View>
          ) : undefined
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            colors={[colors.primary]}
            onRefresh={handleRefresh}
            refreshing={isRefetching}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <ReportListItem
            onPress={() => handleSelectReport(item)}
            report={item}
          />
        )}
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
    padding: 3,
    borderWidth: 1,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipScroll: {
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingTop: 8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
});
