import { Button } from '@/components';
import { strings } from '@/config';
import { AdminHeader, AdminOfflineBanner } from '@/features/admin';
import { ReasonSheet } from '@/features/admin/components/reason-sheet';
import { useSession } from '@/features/auth';
import {
  ModerationActionSheet,
  ModerationSheetMode,
  UserHistoryLine,
} from '@/features/moderation';
import {
  ReportTargetType,
  useAdminReports,
  useSetReportStatus,
} from '@/features/reports';
import { formatTimeAgo } from '@/features/reports/utils/format-time-ago';
import { useTheme } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

function getTargetIcon(targetType: ReportTargetType): keyof typeof Ionicons.glyphMap {
  switch (targetType) {
    case 'post':
      return 'image-outline';
    case 'comment':
      return 'chatbubble-outline';
    case 'story':
      return 'film-outline';
    case 'place':
      return 'business-outline';
    case 'review':
      return 'star-outline';
    case 'message':
      return 'mail-outline';
    case 'profile':
      return 'person-outline';
    default:
      return 'alert-circle-outline';
  }
}

export default function AdminReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();

  const [showDismissSheet, setShowDismissSheet] = useState(false);
  const [moderationMode, setModerationMode] = useState<ModerationSheetMode | null>(null);
  const [showModerationSheet, setShowModerationSheet] = useState(false);
  const [localStatus, setLocalStatus] = useState<string | null>(null);

  // Fetch reports with status 'all' to locate this report
  const { reports, isLoading, isError, refetch } = useAdminReports('all');
  const setStatusMutation = useSetReportStatus();

  const report = useMemo(() => {
    return reports.find(r => r.report_id === id);
  }, [reports, id]);

  const currentStatus = localStatus ?? report?.status;

  const handleOpenModeration = useCallback((mode: ModerationSheetMode) => {
    setModerationMode(mode);
    setShowModerationSheet(true);
  }, []);

  const handleModerationSuccess = useCallback(() => {
    setLocalStatus('actioned');
    Alert.alert(
      strings.common?.ok ?? 'Success',
      strings.moderation.admin.actionSuccess
    );
    refetch();
  }, [refetch]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/admin/reports' as Href);
    }
  }, [router]);

  const canOpenContent = useMemo(() => {
    if (!report) return false;
    return (
      report.target_type === 'post' ||
      report.target_type === 'place' ||
      report.target_type === 'profile'
    );
  }, [report]);

  const handleOpenContent = useCallback(() => {
    if (!report) return;
    if (report.target_type === 'post') {
      router.push(`/post/${report.target_id}` as Href);
    } else if (report.target_type === 'place') {
      router.push(`/place/${report.target_id}` as Href);
    } else if (report.target_type === 'profile') {
      router.push(`/user/${report.target_id}` as Href);
    }
  }, [report, router]);

  const handleMarkReviewing = useCallback(() => {
    if (!report) return;
    Alert.alert(
      strings.reports.admin.markReviewing,
      strings.reports.admin.markReviewingConfirm,
      [
        { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
        {
          text: strings.common.ok,
          onPress: async () => {
            try {
              await setStatusMutation.mutateAsync({
                reportId: report.report_id,
                status: 'reviewing',
              });
            } catch (err) {
              Alert.alert(
                strings.common?.error ?? 'Error',
                err instanceof Error ? err.message : strings.reports.errors.generic
              );
            }
          },
        },
      ]
    );
  }, [report, setStatusMutation]);

  const handleDismissSubmit = useCallback(
    async (note: string) => {
      if (!report) return;
      try {
        await setStatusMutation.mutateAsync({
          reportId: report.report_id,
          status: 'dismissed',
          note,
        });
        setShowDismissSheet(false);
      } catch (err) {
        Alert.alert(
          strings.common?.error ?? 'Error',
          err instanceof Error ? err.message : strings.reports.errors.generic
        );
      }
    },
    [report, setStatusMutation]
  );

  if (isLoading) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdminHeader onBackPress={handleBack} title={strings.reports.admin.title} />
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </View>
    );
  }

  if (isError || !report) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdminHeader onBackPress={handleBack} title={strings.reports.admin.title} />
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
            {report ? strings.reports.errors.generic : strings.reports.errors.notFound}
          </Text>
          <Button
            onPress={() => refetch()}
            style={{ marginTop: spacing.md }}
            title={strings.common?.retry ?? 'Retry'}
            variant="secondary"
          />
        </View>
      </View>
    );
  }

  const reasonInfo = strings.reports.reasons[report.reason] ?? {
    title: report.reason,
    description: '',
  };
  const targetIcon = getTargetIcon(report.target_type);
  const timeFormatted = formatTimeAgo(report.created_at);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader
        onBackPress={handleBack}
        title={strings.reports.title}
      />
      <AdminOfflineBanner />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { padding: spacing.md, paddingBottom: spacing.xxl },
        ]}
      >
        {/* Status and Same Target Badge */}
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons color={colors.primary} name={targetIcon} size={16} />
            <Text
              style={{
                color: colors.primary,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginLeft: 4,
                textTransform: 'uppercase',
              }}
            >
              {report.target_type}
            </Text>
          </View>

          <View
            style={[
              styles.statusChip,
              {
                backgroundColor:
                  currentStatus === 'open'
                    ? '#FFF3E0'
                    : currentStatus === 'reviewing'
                      ? '#E3F2FD'
                      : currentStatus === 'actioned'
                        ? '#E8F5E9'
                        : '#ECEFF1',
                borderColor:
                  currentStatus === 'open'
                    ? '#FFE0B2'
                    : currentStatus === 'reviewing'
                      ? '#BBDEFB'
                      : currentStatus === 'actioned'
                        ? '#C8E6C9'
                        : '#CFD8DC',
                borderRadius: radius.full,
              },
            ]}
          >
            <Text
              style={{
                color:
                  currentStatus === 'open'
                    ? '#E65100'
                    : currentStatus === 'reviewing'
                      ? '#1565C0'
                      : currentStatus === 'actioned'
                        ? '#2E7D32'
                        : '#546E7A',
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                textTransform: 'capitalize',
              }}
            >
              {currentStatus}
            </Text>
          </View>
        </View>

        {/* Red Alert Banner if multiple reports for this target */}
        {report.same_target_reports > 1 && (
          <View
            style={[
              styles.alertCard,
              {
                backgroundColor: '#FFEBEE',
                borderColor: '#FFCDD2',
                borderRadius: radius.md,
                padding: spacing.sm,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Ionicons color="#D32F2F" name="warning-outline" size={20} />
            <Text
              style={{
                color: '#D32F2F',
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginLeft: spacing.xs,
                flex: 1,
              }}
            >
              {strings.reports.admin.reportCountBadge.replace(
                '{count}',
                String(report.same_target_reports)
              )}
            </Text>
          </View>
        )}

        {/* Section: Reason */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.xs,
              lineHeight: typography.lineHeights.xs,
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            {strings.reports.title} Reason
          </Text>
          <Text
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.lg,
              lineHeight: typography.lineHeights.lg,
              marginBottom: 2,
            }}
          >
            {reasonInfo.title}
          </Text>
          {reasonInfo.description ? (
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
              }}
            >
              {reasonInfo.description}
            </Text>
          ) : null}
        </View>

        {/* Section: Reporter Details */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.xs,
              lineHeight: typography.lineHeights.xs,
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            Reporter Information
          </Text>
          <Text
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
              lineHeight: typography.lineHeights.sm,
            }}
          >
            {strings.reports.admin.reportedBy.replace(
              '{username}',
              report.reporter_username || 'anonymous'
            )}
          </Text>
          {timeFormatted ? (
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginTop: 2,
              }}
            >
              {strings.reports.admin.reportedOn.replace('{time}', timeFormatted)}
            </Text>
          ) : null}

          {report.details ? (
            <View
              style={[
                styles.noteBox,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  padding: spacing.sm,
                  marginTop: spacing.sm,
                },
              ]}
            >
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                  marginBottom: 2,
                }}
              >
                Reporter Note:
              </Text>
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                }}
              >
                {report.details}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Section: Target Content */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.xs,
              lineHeight: typography.lineHeights.xs,
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            Target Content
          </Text>

          {report.target_username ? (
            <Text
              style={{
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginBottom: 4,
              }}
            >
              {strings.reports.admin.byUser.replace('{username}', report.target_username)}
            </Text>
          ) : null}

          {report.target_summary ? (
            <Text
              style={{
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginBottom: spacing.sm,
              }}
            >
              {report.target_summary}
            </Text>
          ) : null}

          {report.target_media_url ? (
            <Image
              resizeMode="cover"
              source={{ uri: report.target_media_url }}
              style={[
                styles.mediaPreview,
                {
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceSubtle,
                  marginBottom: spacing.sm,
                },
              ]}
            />
          ) : null}

          {canOpenContent && (
            <View style={{ marginTop: spacing.xs }}>
              <Button
                onPress={handleOpenContent}
                title={strings.reports.admin.openContent}
                variant="outline"
              />
            </View>
          )}
        </View>

        {/* User History Line */}
        {report.target_user_id ? (
          <UserHistoryLine userId={report.target_user_id} />
        ) : null}

        {/* Content Actions */}
        {currentStatus !== 'actioned' && currentStatus !== 'dismissed' && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                textTransform: 'uppercase',
                marginBottom: spacing.sm,
              }}
            >
              {strings.moderation.admin.contentActions}
            </Text>

            {(report.target_type === 'post' || report.target_type === 'comment') && (
              <View style={styles.actionButtonsRow}>
                <View style={{ flex: 1, marginRight: spacing.xs }}>
                  <Button
                    title={strings.moderation.admin.hideContent}
                    onPress={() => handleOpenModeration('hide')}
                    variant="outline"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.xs }}>
                  <Button
                    title={strings.moderation.admin.removeContent}
                    onPress={() => handleOpenModeration('remove')}
                    variant="primary"
                    style={{ backgroundColor: colors.danger }}
                  />
                </View>
              </View>
            )}

            {(report.target_type === 'story' || report.target_type === 'message') && (
              <Button
                title={strings.moderation.admin.removeContent}
                onPress={() => handleOpenModeration('remove')}
                variant="primary"
                style={{ backgroundColor: colors.danger }}
              />
            )}

            {report.target_type === 'review' && (
              <View>
                <Text
                  style={{
                    color: colors.danger,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginBottom: spacing.xs,
                  }}
                >
                  {strings.moderation.admin.deleteReviewWarning}
                </Text>
                <Button
                  title={strings.moderation.admin.deleteReview}
                  onPress={() => handleOpenModeration('delete_review')}
                  variant="primary"
                  style={{ backgroundColor: colors.danger }}
                />
              </View>
            )}

            {report.target_type === 'place' && (
              <Button
                title={strings.moderation.admin.openInAllPlaces}
                onPress={() => router.push('/admin/places' as Href)}
                variant="secondary"
              />
            )}
          </View>
        )}

        {/* User Actions */}
        {currentStatus !== 'actioned' &&
          currentStatus !== 'dismissed' &&
          report.target_user_id &&
          report.target_user_id !== user?.id && (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                  textTransform: 'uppercase',
                  marginBottom: spacing.sm,
                }}
              >
                {strings.moderation.admin.userActions}
              </Text>
              <View style={styles.actionButtonsRow}>
                <View style={{ flex: 1, marginRight: 4 }}>
                  <Button
                    title={strings.moderation.admin.warnUser}
                    onPress={() => handleOpenModeration('warn')}
                    variant="outline"
                  />
                </View>
                <View style={{ flex: 1, marginHorizontal: 4 }}>
                  <Button
                    title={strings.moderation.admin.suspendUser}
                    onPress={() => handleOpenModeration('suspend')}
                    variant="secondary"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 4 }}>
                  <Button
                    title={strings.moderation.admin.banUser}
                    onPress={() => handleOpenModeration('ban')}
                    variant="primary"
                    style={{ backgroundColor: colors.danger }}
                  />
                </View>
              </View>
            </View>
          )}

        {/* Section: Resolution (if reviewed or dismissed) */}
        {(report.status === 'dismissed' || report.status === 'reviewing') && (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                textTransform: 'uppercase',
                marginBottom: 4,
              }}
            >
              Resolution
            </Text>
            {report.resolution_note ? (
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                  marginBottom: 4,
                }}
              >
                {report.resolution_note}
              </Text>
            ) : null}
            {report.reviewed_at ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                }}
              >
                Reviewed: {formatTimeAgo(report.reviewed_at)}
              </Text>
            ) : null}
          </View>
        )}

        {/* Actions */}
        <View style={styles.actionsContainer}>
          {report.status !== 'reviewing' && report.status !== 'dismissed' && (
            <View style={{ marginBottom: spacing.sm }}>
              <Button
                disabled={setStatusMutation.isPending}
                loading={setStatusMutation.isPending}
                onPress={handleMarkReviewing}
                title={strings.reports.admin.markReviewing}
                variant="secondary"
              />
            </View>
          )}

          {report.status !== 'dismissed' && (
            <Button
              disabled={setStatusMutation.isPending}
              onPress={() => setShowDismissSheet(true)}
              title={strings.reports.admin.dismiss}
              variant="outline"
            />
          )}
        </View>
      </ScrollView>

      {/* Dismissal Reason Sheet */}
      <ReasonSheet
        isLoading={setStatusMutation.isPending}
        onClose={() => setShowDismissSheet(false)}
        onSubmit={handleDismissSubmit}
        placeholder={strings.reports.admin.dismissPlaceholder}
        submitLabel={strings.reports.admin.confirmDismiss}
        subtitle={strings.reports.admin.dismissPrompt}
        title={strings.reports.admin.dismissTitle}
        visible={showDismissSheet}
      />

      {/* Moderation Action Sheet */}
      <ModerationActionSheet
        visible={showModerationSheet}
        mode={moderationMode}
        reportId={report.report_id}
        targetUserId={report.target_user_id}
        initialReason={report.reason}
        onClose={() => setShowModerationSheet(false)}
        onSuccess={handleModerationSuccess}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  card: {
    borderWidth: 1,
  },
  noteBox: {
    borderWidth: 1,
  },
  mediaPreview: {
    width: '100%',
    height: 200,
  },
  actionsContainer: {
    marginTop: 8,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
