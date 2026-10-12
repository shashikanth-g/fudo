import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, ScreenContainer } from '@/components';
import { appConfig, strings } from '@/config';
import { useTheme } from '@/theme';

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <ScreenContainer scrollable={false} contentContainerStyle={styles.container}>
      {/* Hero section */}
      <View style={styles.heroSection}>
        <View
          style={[
            styles.brandIconWrapper,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.xl,
            },
          ]}
        >
          <Ionicons name="restaurant" size={48} color={colors.primary} />
        </View>

        <Text
          style={[
            styles.appName,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xxl + 4,
              lineHeight: typography.lineHeights.xxl + 4,
              marginTop: spacing.md,
            },
          ]}
        >
          {appConfig.appName}
        </Text>

        <Text
          style={[
            styles.tagline,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.lg,
              lineHeight: typography.lineHeights.lg,
              marginTop: spacing.sm,
            },
          ]}
        >
          {appConfig.tagline}
        </Text>
      </View>

      {/* Action buttons */}
      <View style={styles.actionsSection}>
        <Button
          title={strings.auth.welcome.createAccount}
          onPress={() => router.push('/(auth)/sign-up')}
          variant="primary"
          style={{ marginBottom: spacing.md }}
        />

        <Button
          title={strings.auth.welcome.logIn}
          onPress={() => router.push('/(auth)/log-in')}
          variant="outline"
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    paddingVertical: 32,
  },
  heroSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 48,
  },
  brandIconWrapper: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  appName: {
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  tagline: {
    textAlign: 'center',
    maxWidth: 280,
  },
  actionsSection: {
    width: '100%',
    paddingBottom: 16,
  },
});
