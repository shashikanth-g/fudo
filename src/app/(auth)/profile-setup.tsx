import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, ScreenContainer, TextField } from '@/components';
import { strings } from '@/config';
import { useProfileSetup, useSession } from '@/features/auth';
import { useTheme } from '@/theme';

export default function ProfileSetupScreen() {
  const router = useRouter();
  const { user, logOut } = useSession();
  const profileSetupMutation = useProfileSetup();
  const { colors, spacing, radius, typography } = useTheme();

  // Prepopulate display name if present in user metadata
  const initialName =
    (user?.user_metadata?.display_name as string) ||
    (user?.user_metadata?.full_name as string) ||
    '';

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState(initialName);
  const [bio, setBio] = useState('');

  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [bioError, setBioError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    let isValid = true;
    setUsernameError(null);
    setDisplayNameError(null);
    setBioError(null);
    setGeneralError(null);

    // Username validation: 3-30 chars, lowercase letters, numbers, underscore, dot
    const cleanUsername = username.trim().toLowerCase();
    const usernameRegex = /^[a-z0-9_.]{3,30}$/;

    if (!cleanUsername) {
      setUsernameError(strings.auth.validation.usernameRequired);
      isValid = false;
    } else if (!usernameRegex.test(cleanUsername)) {
      setUsernameError(strings.auth.validation.usernameInvalid);
      isValid = false;
    }

    // Display Name validation
    const cleanDisplayName = displayName.trim();
    if (!cleanDisplayName) {
      setDisplayNameError(strings.auth.validation.displayNameRequired);
      isValid = false;
    } else if (cleanDisplayName.length > 50) {
      setDisplayNameError(strings.auth.validation.displayNameTooLong);
      isValid = false;
    }

    // Bio validation
    if (bio.length > 200) {
      setBioError(strings.auth.validation.bioTooLong);
      isValid = false;
    }

    return isValid;
  };

  const handleCompleteSetup = async () => {
    if (!validate()) return;

    try {
      setLoading(true);
      await profileSetupMutation.mutateAsync({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        bio: bio.trim() || undefined,
      });

      // Navigate to tabs
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : strings.auth.errors.generic;
      if (message.includes(strings.auth.validation.usernameTaken)) {
        setUsernameError(strings.auth.validation.usernameTaken);
      } else {
        setGeneralError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogOutPress = () => {
    const title = strings.auth.profileSetup.logOutDialog.title;
    const message = strings.auth.profileSetup.logOutDialog.message;

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) {
        performLogOut();
      }
    } else {
      Alert.alert(title, message, [
        {
          text: strings.auth.profileSetup.logOutDialog.cancel,
          style: 'cancel',
        },
        {
          text: strings.auth.profileSetup.logOutDialog.confirm,
          style: 'destructive',
          onPress: performLogOut,
        },
      ]);
    }
  };

  const performLogOut = async () => {
    try {
      setLoading(true);
      await logOut();
      router.replace('/(auth)/welcome');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : strings.auth.errors.generic;
      setGeneralError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View
          style={[
            styles.avatarBadge,
            {
              backgroundColor: colors.primaryMuted,
              borderRadius: radius.lg,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Ionicons name="person" size={32} color={colors.primary} />
        </View>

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
          {strings.auth.profileSetup.title}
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
          {strings.auth.profileSetup.subtitle}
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
        label={strings.auth.profileSetup.usernameLabel}
        placeholder={strings.auth.profileSetup.usernamePlaceholder}
        value={username}
        onChangeText={text => {
          setUsername(text.toLowerCase());
          if (usernameError) setUsernameError(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        error={usernameError}
        helperText={!usernameError ? strings.auth.profileSetup.usernameHint : undefined}
      />

      <TextField
        label={strings.auth.profileSetup.displayNameLabel}
        placeholder={strings.auth.profileSetup.displayNamePlaceholder}
        value={displayName}
        onChangeText={text => {
          setDisplayName(text);
          if (displayNameError) setDisplayNameError(null);
        }}
        error={displayNameError}
      />

      <TextField
        label={strings.auth.profileSetup.bioLabel}
        placeholder={strings.auth.profileSetup.bioPlaceholder}
        value={bio}
        onChangeText={text => {
          setBio(text);
          if (bioError) setBioError(null);
        }}
        multiline
        numberOfLines={3}
        maxLength={200}
        error={bioError}
        helperText={`${bio.length}/200`}
      />

      <Button
        title={strings.auth.profileSetup.submitButton}
        onPress={handleCompleteSetup}
        loading={loading}
        disabled={loading}
        variant="primary"
        style={{ marginTop: spacing.md, marginBottom: spacing.xs }}
      />

      <Button
        title={strings.auth.profileSetup.logOutButton}
        onPress={handleLogOutPress}
        disabled={loading}
        variant="text"
        style={{ marginBottom: spacing.xl }}
        textStyle={{
          color: colors.textMuted,
          fontFamily: typography.fontFamily.medium,
          fontSize: typography.sizes.sm,
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
  },
  avatarBadge: {
    alignSelf: 'flex-start',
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
});
