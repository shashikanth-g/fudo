import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { useMyRestriction } from '../hooks';

export const RestrictionBanner = memo(function RestrictionBanner() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { isRestricted, bannerText } = useMyRestriction();

  if (!isRestricted || !bannerText) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={bannerText}
      style={[
        styles.container,
        {
          backgroundColor: colors.restrictionBannerBg,
          borderColor: colors.restrictionBannerBorder,
          borderRadius: radius.md,
          marginHorizontal: spacing.md,
          marginTop: spacing.xs,
          marginBottom: spacing.xs,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
        },
      ]}
    >
      <Ionicons
        name="alert-circle"
        size={18}
        color={colors.restrictionBannerText}
        style={{ marginRight: spacing.xs }}
      />
      <Text
        style={[
          styles.text,
          {
            color: colors.restrictionBannerText,
            fontFamily: typography.fontFamily.medium,
            fontSize: typography.sizes.xs,
            lineHeight: typography.lineHeights.xs,
          },
        ]}
      >
        {bannerText}
      </Text>
      <TouchableOpacity
        onPress={() => router.push('/settings/notices' as Href)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={strings.moderation.restriction.detailsButton}
        style={[
          styles.detailsButton,
          {
            backgroundColor: colors.surface,
            borderColor: colors.restrictionBannerBorder,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.xs,
            paddingVertical: 2,
            marginLeft: spacing.xs,
          },
        ]}
      >
        <Text
          style={{
            color: colors.restrictionBannerText,
            fontFamily: typography.fontFamily.bold,
            fontSize: typography.sizes.xs,
          }}
        >
          {strings.moderation.restriction.detailsButton}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  text: {
    flex: 1,
  },
  detailsButton: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
