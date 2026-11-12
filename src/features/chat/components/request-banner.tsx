import React, { memo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';

interface RequestBannerProps {
  username: string;
  onAccept: () => void;
  onDecline: () => void;
  isLoading?: boolean;
}

export const RequestBanner = memo(function RequestBanner({
  username,
  onAccept,
  onDecline,
  isLoading = false,
}: RequestBannerProps) {
  const { colors, typography, spacing, radius } = useTheme();

  const title = strings.chat.requestBanner.replace(
    '{username}',
    username ? `@${username}` : 'This user'
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
        },
      ]}
    >
      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: typography.sizes.sm,
            textAlign: 'center',
            marginBottom: spacing.md,
          },
        ]}
      >
        {title}
      </Text>

      {isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <View style={[styles.actionsRow, { gap: spacing.md }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onDecline}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.decline}
            style={[
              styles.declineButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.sm + 2,
              },
            ]}
          >
            <Text
              style={[
                styles.declineText,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.decline}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onAccept}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.accept}
            style={[
              styles.acceptButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingVertical: spacing.sm + 2,
              },
            ]}
          >
            <Text
              style={[
                styles.acceptText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.chat.accept}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {},
  actionsRow: {
    flexDirection: 'row',
    width: '100%',
  },
  declineButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  declineText: {},
  acceptButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: {},
});

