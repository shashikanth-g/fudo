import React, { memo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { AdminReportItem, ReportTargetType } from '../types';
import { formatTimeAgo } from '../utils/format-time-ago';

export interface ReportListItemProps {
  report: AdminReportItem;
  onPress: () => void;
}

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

export const ReportListItem = memo(function ReportListItem({
  report,
  onPress,
}: ReportListItemProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const reasonTitle =
    strings.reports.reasons[report.reason]?.title ?? report.reason;

  const targetIcon = getTargetIcon(report.target_type);
  const timeFormatted = formatTimeAgo(report.created_at);

  const getStatusColor = () => {
    switch (report.status) {
      case 'open':
        return { bg: '#FFF3E0', text: '#E65100', border: '#FFE0B2' };
      case 'reviewing':
        return { bg: '#E3F2FD', text: '#1565C0', border: '#BBDEFB' };
      case 'actioned':
        return { bg: '#E8F5E9', text: '#2E7D32', border: '#C8E6C9' };
      case 'dismissed':
        return { bg: '#ECEFF1', text: '#546E7A', border: '#CFD8DC' };
      default:
        return { bg: colors.surfaceSubtle, text: colors.textMuted, border: colors.border };
    }
  };

  const statusStyle = getStatusColor();

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          marginBottom: spacing.sm,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.typeBadge}>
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

        <View style={styles.statusChipsRow}>
          {report.same_target_reports > 1 && (
            <View
              style={[
                styles.sameTargetBadge,
                {
                  backgroundColor: '#FFEBEE',
                  borderColor: '#FFCDD2',
                  borderRadius: radius.full,
                  marginRight: spacing.xs,
                },
              ]}
            >
              <Text
                style={{
                  color: '#D32F2F',
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                }}
              >
                {strings.reports.admin.reportCountBadge.replace(
                  '{count}',
                  String(report.same_target_reports)
                )}
              </Text>
            </View>
          )}

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: statusStyle.bg,
                borderColor: statusStyle.border,
                borderRadius: radius.full,
              },
            ]}
          >
            <Text
              style={{
                color: statusStyle.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                textTransform: 'capitalize',
              }}
            >
              {report.status}
            </Text>
          </View>
        </View>
      </View>

      {/* Main Content Info */}
      <View style={styles.contentRow}>
        <View style={styles.infoCol}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
              lineHeight: typography.lineHeights.base,
              marginBottom: 2,
            }}
          >
            {reasonTitle}
          </Text>

          {report.target_summary ? (
            <Text
              numberOfLines={2}
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginBottom: 4,
              }}
            >
              {report.target_summary}
            </Text>
          ) : null}

          {/* Usernames and Time */}
          <View style={styles.metaRow}>
            {report.target_username ? (
              <Text
                numberOfLines={1}
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                  marginRight: 8,
                }}
              >
                {strings.reports.admin.byUser.replace('{username}', report.target_username)}
              </Text>
            ) : null}

            {report.reporter_username ? (
              <Text
                numberOfLines={1}
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                  marginRight: 8,
                }}
              >
                {strings.reports.admin.reportedBy.replace(
                  '{username}',
                  report.reporter_username
                )}
              </Text>
            ) : null}

            {timeFormatted ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  lineHeight: typography.lineHeights.xs,
                }}
              >
                {timeFormatted}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Thumbnail preview if media available */}
        {report.target_media_url ? (
          <Image
            resizeMode="cover"
            source={{ uri: report.target_media_url }}
            style={[
              styles.thumbnail,
              {
                borderRadius: radius.sm,
                backgroundColor: colors.surfaceSubtle,
              },
            ]}
          />
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sameTargetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCol: {
    flex: 1,
    marginRight: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  thumbnail: {
    width: 48,
    height: 48,
  },
});
