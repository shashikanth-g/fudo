import React, { memo } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { MyNoticeItem } from '../types';
import { formatNoticeDate } from '../utils/format-date';

interface NoticeItemProps {
  notice: MyNoticeItem;
  onPress: (notice: MyNoticeItem) => void;
  onAppeal: (notice: MyNoticeItem) => void;
}

export const NoticeItem = memo(function NoticeItem({
  notice,
  onPress,
  onAppeal,
}: NoticeItemProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const formattedDate = formatNoticeDate(notice.created_at);

  return (
    <TouchableOpacity
      onPress={() => onPress(notice)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${notice.title}, ${notice.is_read ? 'read' : 'unread'}`}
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
      {/* Header: Unread indicator, Title, Date */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrapper}>
          {!notice.is_read && (
            <View
              accessibilityRole="image"
              accessibilityLabel={strings.moderation.notices.unreadBadge}
              style={[
                styles.unreadDot,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.full,
                },
              ]}
            />
          )}
          <Text
            numberOfLines={2}
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: notice.is_read
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                lineHeight: typography.lineHeights.base,
              },
            ]}
          >
            {notice.title}
          </Text>
        </View>

        <Text
          style={[
            styles.dateText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {formattedDate}
        </Text>
      </View>

      {/* Body text */}
      <Text
        style={[
          styles.bodyText,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.regular,
            fontSize: typography.sizes.sm,
            lineHeight: typography.lineHeights.sm,
            marginTop: 6,
          },
        ]}
      >
        {notice.body}
      </Text>

      {/* Quoted Content Snapshot when present */}
      {notice.content_summary ? (
        <View
          style={[
            styles.quoteBox,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderLeftColor: colors.primary,
              borderRadius: radius.sm,
              padding: spacing.sm,
              marginTop: spacing.sm,
            },
          ]}
        >
          <Text
            numberOfLines={4}
            style={[
              styles.quoteText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                fontStyle: 'italic',
              },
            ]}
          >
            &ldquo;{notice.content_summary}&rdquo;
          </Text>
        </View>
      ) : null}

      {/* Appeal Section / Status */}
      <View style={styles.footerRow}>
        {notice.can_appeal && !notice.appeal_status ? (
          <TouchableOpacity
            onPress={() => onAppeal(notice)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.moderation.notices.appealButton}
            style={[
              styles.appealButton,
              {
                borderColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: 4,
              },
            ]}
          >
            <Text
              style={{
                color: colors.primary,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.moderation.notices.appealButton}
            </Text>
          </TouchableOpacity>
        ) : null}

        {notice.appeal_status === 'open' && (
          <View
            style={[
              styles.statusChip,
              {
                backgroundColor: colors.warningChipBg,
                borderColor: colors.warningChipBorder,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="time-outline" size={13} color={colors.warningChipText} />
            <Text
              style={{
                color: colors.warningChipText,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginLeft: 4,
              }}
            >
              {strings.moderation.notices.appealSentBadge}
            </Text>
          </View>
        )}

        {notice.appeal_status === 'overturned' && (
          <View
            style={[
              styles.statusChip,
              {
                backgroundColor: '#E8F5E9',
                borderColor: '#C8E6C9',
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="checkmark-circle" size={13} color={colors.success} />
            <Text
              style={{
                color: colors.success,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginLeft: 4,
              }}
            >
              {strings.moderation.notices.appealAcceptedBadge}
            </Text>
          </View>
        )}

        {notice.appeal_status === 'upheld' && (
          <View
            style={[
              styles.statusChip,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="close-circle-outline" size={13} color={colors.textMuted} />
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
                marginLeft: 4,
              }}
            >
              {strings.moderation.notices.appealNotAcceptedBadge}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  unreadDot: {
    width: 8,
    height: 8,
    marginRight: 6,
  },
  title: {
    flex: 1,
  },
  dateText: {},
  bodyText: {},
  quoteBox: {
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  quoteText: {},
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  appealButton: {
    borderWidth: 1,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
});
