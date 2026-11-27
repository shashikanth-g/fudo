import React, { memo, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { useLiftSanction, useUserModerationSummary } from '../hooks';
import { formatRestrictionDate } from '../utils/format-date';

interface UserHistoryLineProps {
  userId: string | null | undefined;
}

export const UserHistoryLine = memo(function UserHistoryLine({
  userId,
}: UserHistoryLineProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const { data: summary, isLoading, isError } = useUserModerationSummary(userId);
  const liftSanctionMutation = useLiftSanction();

  const handleLift = useCallback(() => {
    if (!summary?.active_sanction_id) return;

    Alert.alert(
      strings.moderation.admin.liftConfirmTitle,
      strings.moderation.admin.liftConfirmMessage,
      [
        { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
        {
          text: strings.moderation.admin.liftAction,
          style: 'destructive',
          onPress: async () => {
            try {
              await liftSanctionMutation.mutateAsync({
                sanctionId: summary.active_sanction_id as string,
              });
              Alert.alert(
                strings.common?.ok ?? 'Success',
                strings.moderation.admin.liftSuccess
              );
            } catch (err) {
              Alert.alert(
                strings.common?.error ?? 'Error',
                err instanceof Error ? err.message : strings.moderation.errors.generic
              );
            }
          },
        },
      ]
    );
  }, [summary, liftSanctionMutation]);

  if (!userId) return null;

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (isError || !summary) return null;

  const summaryText = strings.moderation.admin.historySummary
    .replace('{warnings}', String(summary.warnings))
    .replace('{removals}', String(summary.removals))
    .replace('{suspensions}', String(summary.suspensions))
    .replace('{bans}', String(summary.bans));

  const hasActiveSanction = Boolean(summary.active_sanction_id && summary.active_kind);
  const sanctionChipText =
    summary.active_kind === 'suspension' && summary.active_until
      ? strings.moderation.admin.suspendedChip.replace(
          '{date}',
          formatRestrictionDate(summary.active_until)
        )
      : strings.moderation.admin.bannedChip;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text
          style={{
            color: colors.textMuted,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: typography.sizes.xs,
            lineHeight: typography.lineHeights.xs,
            textTransform: 'uppercase',
          }}
        >
          {strings.moderation.admin.historyTitle}
        </Text>
      </View>

      <Text
        style={{
          color: colors.text,
          fontFamily: typography.fontFamily.medium,
          fontSize: typography.sizes.sm,
          lineHeight: typography.lineHeights.sm,
          marginTop: 4,
        }}
      >
        {summaryText}
      </Text>

      {hasActiveSanction && (
        <View style={styles.sanctionRow}>
          <View
            style={[
              styles.sanctionChip,
              {
                backgroundColor: colors.dangerChipBg,
                borderColor: colors.dangerChipBorder,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="alert-circle" size={14} color={colors.dangerChipText} />
            <Text
              style={{
                color: colors.dangerChipText,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
                marginLeft: 4,
              }}
            >
              {sanctionChipText}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleLift}
            disabled={liftSanctionMutation.isPending}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.moderation.admin.liftAction}
            style={[
              styles.liftButton,
              {
                borderColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.sm,
                paddingVertical: 2,
              },
            ]}
          >
            {liftSanctionMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.moderation.admin.liftAction}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
  },
  loadingContainer: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sanctionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  sanctionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  liftButton: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
