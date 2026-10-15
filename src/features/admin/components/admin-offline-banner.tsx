import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useOnlineStatus } from '@/features/map/hooks';
import { useTheme } from '@/theme';

export function AdminOfflineBanner() {
  const isOnline = useOnlineStatus();
  const { colors, radius, spacing, typography } = useTheme();

  if (isOnline) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.sm,
          marginBottom: spacing.sm,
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
        style={[
          styles.text,
          {
            color: colors.textMuted,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.xs,
            flex: 1,
          },
        ]}
      >
        {strings.admin.offlineBanner}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {},
});
