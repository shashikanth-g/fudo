import React, { memo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, TextField } from '@/components';
import { strings } from '@/config';
import { useIsAdmin } from '@/features/admin';
import { useTheme } from '@/theme';
import { useDeleteMyAccount } from '../hooks';

export const DeleteAccountScreen = memo(function DeleteAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { isAdmin } = useIsAdmin();
  const deleteAccountMutation = useDeleteMyAccount();

  const [confirmInput, setConfirmInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isExactDelete = confirmInput === 'DELETE';
  const canDelete = isExactDelete && !isAdmin && !deleteAccountMutation.isPending;

  const handleDelete = async () => {
    if (!canDelete) return;

    setErrorMessage(null);

    try {
      await deleteAccountMutation.mutateAsync('DELETE');
      // Navigation to welcome screen happens automatically via session state / navigation guard,
      // but explicitly replace to ensure clean redirect
      router.replace('/(auth)/welcome');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.auth.errors.generic;
      setErrorMessage(msg);
      Alert.alert(strings.common.error, msg);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12),
            borderBottomColor: colors.border,
            backgroundColor: colors.surface,
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings' as Href))}
          disabled={deleteAccountMutation.isPending}
          accessibilityRole="button"
          accessibilityLabel={strings.common.cancel}
          style={[styles.headerButton, { padding: spacing.xs }]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.settings.deleteAccount.screenTitle}
        </Text>

        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + 40,
            paddingTop: spacing.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Warning Icon & Title */}
        <View style={styles.iconContainer}>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.danger,
              },
            ]}
          >
            <Ionicons name="warning" size={40} color={colors.danger} />
          </View>
        </View>

        <Text
          style={[
            styles.warningTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xl,
              marginTop: spacing.lg,
              textAlign: 'center',
            },
          ]}
        >
          {strings.settings.deleteAccount.warningTitle}
        </Text>

        {/* Warning Explanation Card */}
        <View
          style={[
            styles.warningCard,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.danger,
              borderRadius: radius.md,
              padding: spacing.md,
              marginTop: spacing.lg,
            },
          ]}
        >
          <Text
            style={[
              styles.warningMessage,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
              },
            ]}
          >
            {strings.settings.deleteAccount.warningMessage}
          </Text>
        </View>

        {/* Error Banner */}
        {errorMessage ? (
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.danger,
                borderRadius: radius.sm,
                padding: spacing.sm,
                marginTop: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.errorText,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {/* Admin Restriction Banner */}
        {isAdmin ? (
          <View
            style={[
              styles.adminCard,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
                marginTop: spacing.lg,
              },
            ]}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color={colors.primary}
              style={{ marginBottom: spacing.xs }}
            />
            <Text
              style={[
                styles.adminText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.settings.deleteAccount.adminError}
            </Text>
          </View>
        ) : (
          /* Normal User Deletion Confirmation Input */
          <View style={{ marginTop: spacing.xl }}>
            <Text
              style={[
                styles.promptText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.settings.deleteAccount.typeConfirmPrompt}
            </Text>

            <TextField
              placeholder={strings.settings.deleteAccount.confirmPlaceholder}
              value={confirmInput}
              onChangeText={setConfirmInput}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!deleteAccountMutation.isPending}
            />

            <View style={{ marginTop: spacing.xl }}>
              <Button
                title={
                  deleteAccountMutation.isPending
                    ? strings.settings.deleteAccount.deleting
                    : strings.settings.deleteAccount.deleteButton
                }
                onPress={handleDelete}
                disabled={!canDelete}
                variant="primary"
                style={{ backgroundColor: canDelete ? colors.danger : colors.surfaceSubtle }}
                textStyle={{ color: canDelete ? '#FFFFFF' : colors.textMuted }}
                loading={deleteAccountMutation.isPending}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {},
  headerTitle: {},
  scrollContent: {},
  iconContainer: {
    alignItems: 'center',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningTitle: {},
  warningCard: {
    borderWidth: 1,
  },
  warningMessage: {},
  errorCard: {
    borderWidth: 1,
  },
  errorText: {},
  adminCard: {
    borderWidth: 1,
    alignItems: 'center',
  },
  adminText: {
    textAlign: 'center',
  },
  promptText: {},
});
