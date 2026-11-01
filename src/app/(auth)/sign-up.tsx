import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, ScreenContainer, TextField } from '@/components';
import { strings } from '@/config';
import { RoleSelector, useSession } from '@/features/auth';
import { useTheme } from '@/theme';
import { AccountType } from '@/types/database';

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp } = useSession();
  const { colors, spacing, typography } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<AccountType>('user');

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [emailConfirmationRequired, setEmailConfirmationRequired] = useState(false);

  const validate = (): boolean => {
    let isValid = true;
    setEmailError(null);
    setPasswordError(null);
    setConfirmPasswordError(null);
    setGeneralError(null);

    // Email validation
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail) {
      setEmailError(strings.auth.validation.emailRequired);
      isValid = false;
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError(strings.auth.validation.emailInvalid);
      isValid = false;
    }

    // Password validation
    if (!password) {
      setPasswordError(strings.auth.validation.passwordRequired);
      isValid = false;
    } else if (password.length < 8) {
      setPasswordError(strings.auth.validation.passwordTooShort);
      isValid = false;
    }

    // Confirm password validation
    if (!confirmPassword) {
      setConfirmPasswordError(strings.auth.validation.passwordRequired);
      isValid = false;
    } else if (password !== confirmPassword) {
      setConfirmPasswordError(strings.auth.validation.passwordMismatch);
      isValid = false;
    }

    return isValid;
  };

  const handleSignUp = async () => {
    if (!validate()) return;

    try {
      setLoading(true);
      const res = await signUp({
        email,
        password,
        accountType: role,
      });

      // If email confirmation is enabled on Supabase, signUp succeeds without session
      if (!res.session) {
        setEmailConfirmationRequired(true);
      }
      // If res.session is present, root layout redirect automatically proceeds to profile-setup
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : strings.auth.errors.generic;
      setGeneralError(message);
    } finally {
      setLoading(false);
    }
  };

  if (emailConfirmationRequired) {
    return (
      <ScreenContainer>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => setEmailConfirmationRequired(false)}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.backButton, { marginBottom: spacing.md }]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={[styles.confirmationCard, { paddingVertical: spacing.xxl }]}>
          <View
            style={[
              styles.confirmationIconContainer,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                marginBottom: spacing.xl,
              },
            ]}
          >
            <Ionicons name="mail-outline" size={48} color={colors.primary} />
          </View>

          <Text
            style={[
              styles.confirmationTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xxl,
                lineHeight: typography.lineHeights.xxl,
                marginBottom: spacing.sm,
              },
            ]}
          >
            {strings.auth.signUp.confirmationTitle}
          </Text>

          <Text
            style={[
              styles.confirmationMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.base,
                lineHeight: typography.lineHeights.base,
                marginBottom: spacing.xxl,
              },
            ]}
          >
            {strings.auth.signUp.confirmationMessage}
          </Text>

          <Button
            title={strings.auth.signUp.goToLogInButton}
            onPress={() => router.replace('/(auth)/log-in')}
            variant="primary"
            style={{ width: '100%' }}
          />
        </View>
      </ScreenContainer>
    );
  }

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
          {strings.auth.signUp.title}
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
          {strings.auth.signUp.subtitle}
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

      {/* Role Selection */}
      <RoleSelector selectedRole={role} onSelectRole={setRole} />

      {/* Form Fields */}
      <TextField
        label={strings.auth.signUp.emailLabel}
        placeholder={strings.auth.signUp.emailPlaceholder}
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
        label={strings.auth.signUp.passwordLabel}
        placeholder={strings.auth.signUp.passwordPlaceholder}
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

      <TextField
        label={strings.auth.signUp.confirmPasswordLabel}
        placeholder={strings.auth.signUp.confirmPasswordPlaceholder}
        value={confirmPassword}
        onChangeText={text => {
          setConfirmPassword(text);
          if (confirmPasswordError) setConfirmPasswordError(null);
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        error={confirmPasswordError}
      />

      {/* Submit Button */}
      <Button
        title={strings.auth.signUp.submitButton}
        onPress={handleSignUp}
        loading={loading}
        disabled={loading}
        variant="primary"
        style={{ marginTop: spacing.md, marginBottom: spacing.lg }}
      />

      {/* Switch to login link */}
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
          {strings.auth.signUp.alreadyHaveAccount}{' '}
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/(auth)/log-in')}
          accessibilityRole="button"
          accessibilityLabel={strings.auth.signUp.logInLink}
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
            {strings.auth.signUp.logInLink}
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
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 24,
  },
  footerText: {},
  footerLink: {},
  confirmationCard: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmationIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmationTitle: {
    textAlign: 'center',
  },
  confirmationMessage: {
    textAlign: 'center',
  },
});
