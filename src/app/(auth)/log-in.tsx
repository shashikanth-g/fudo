import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, ScreenContainer, TextField } from '@/components';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useTheme } from '@/theme';

export default function LogInScreen() {
  const router = useRouter();
  const { logIn } = useSession();
  const { colors, spacing, typography } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    let isValid = true;
    setEmailError(null);
    setPasswordError(null);
    setGeneralError(null);

    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      setEmailError(strings.auth.validation.emailRequired);
      isValid = false;
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError(strings.auth.validation.emailInvalid);
      isValid = false;
    }

    if (!password) {
      setPasswordError(strings.auth.validation.passwordRequired);
      isValid = false;
    }

    return isValid;
  };

  const handleLogIn = async () => {
    if (!validate()) return;

    try {
      setLoading(true);
      await logIn({ email, password });
      // The session listener in root layout will redirect to (tabs) or profile-setup
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : strings.auth.errors.generic;
      setGeneralError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(strings.auth.logIn.forgotPassword, strings.auth.logIn.forgotPasswordComingSoon, [
      { text: strings.common.ok },
    ]);
  };

  return (
    <ScreenContainer>
      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.backButton, { marginBottom: spacing.md }]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xxl,
              lineHeight: typography.lineHeights.xxl,
            },
          ]}
        >
          {strings.auth.logIn.title}
        </Text>

        <Text
          style={[
            styles.subtitle,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.base,
              lineHeight: typography.lineHeights.base,
              marginTop: spacing.xs,
              marginBottom: spacing.xl,
            },
          ]}
        >
          {strings.auth.logIn.subtitle}
        </Text>
      </View>

      {/* General error banner */}
      {generalError ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.danger,
              borderRadius: 8,
              padding: spacing.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
          <Text
            style={[
              styles.errorBannerText,
              {
                color: colors.danger,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {generalError}
          </Text>
        </View>
      ) : null}

      {/* Form Fields */}
      <TextField
        label={strings.auth.logIn.emailLabel}
        placeholder={strings.auth.logIn.emailPlaceholder}
        value={email}
        onChangeText={text => {
          setEmail(text);
          if (emailError) setEmailError(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={emailError}
      />

      <TextField
        label={strings.auth.logIn.passwordLabel}
        placeholder={strings.auth.logIn.passwordPlaceholder}
        value={password}
        onChangeText={text => {
          setPassword(text);
          if (passwordError) setPasswordError(null);
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        error={passwordError}
      />

      {/* Forgot password link */}
      <View style={styles.forgotPasswordRow}>
        <TouchableOpacity
          onPress={handleForgotPassword}
          accessibilityRole="button"
          accessibilityLabel={strings.auth.logIn.forgotPassword}
        >
          <Text
            style={[
              styles.forgotPasswordText,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.auth.logIn.forgotPassword}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Submit Button */}
      <Button
        title={strings.auth.logIn.submitButton}
        onPress={handleLogIn}
        loading={loading}
        disabled={loading}
        variant="primary"
        style={{ marginTop: spacing.md, marginBottom: spacing.lg }}
      />

      {/* Switch to sign up link */}
      <View style={styles.footerRow}>
        <Text
          style={[
            styles.footerText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {strings.auth.logIn.noAccount}{' '}
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/(auth)/sign-up')}
          accessibilityRole="button"
          accessibilityLabel={strings.auth.logIn.signUpLink}
        >
          <Text
            style={[
              styles.footerLink,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.sm,
              },
            ]}
          >
            {strings.auth.logIn.signUpLink}
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  title: {},
  subtitle: {},
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
  },
  forgotPasswordRow: {
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  forgotPasswordText: {},
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 24,
  },
  footerText: {},
  footerLink: {},
});
