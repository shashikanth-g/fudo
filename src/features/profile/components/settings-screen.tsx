import React, { memo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Button, SegmentedControl, TextField } from '@/components';
import { appConfig, strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { clearRecentSearches } from '@/features/map/utils';
import { useUnreadNoticeCount } from '@/features/moderation';
import { ThemePreference, useTheme } from '@/theme';
import { useChangePassword } from '../hooks';

export const SettingsScreen = memo(function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography, preference, setPreference } = useTheme();
  const { user, logOut } = useSession();
  const { data: profile } = useProfile();
  const { data: unreadNoticesCount } = useUnreadNoticeCount();
  const changePasswordMutation = useChangePassword();

  // Change password modal state
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Clear recents feedback state
  const [recentsCleared, setRecentsCleared] = useState(false);

  const appVersion =
    Constants.expoConfig?.version ??
    (Constants.manifest2?.extra?.expoClient?.version as string | undefined) ??
    '1.0.0';

  const isOwner = profile?.account_type === 'owner';
  const roleLabel = isOwner
    ? strings.profile.accountTypes.owner
    : strings.profile.accountTypes.user;

  const handleClearRecents = async () => {
    await clearRecentSearches();
    setRecentsCleared(true);
    setTimeout(() => setRecentsCleared(false), 2500);
  };

  const handleOpenLocationSettings = () => {
    void Linking.openSettings();
  };

  const handleOpenPolicy = () => {
    Alert.alert(
      strings.settings.privacy.comingSoonTitle,
      strings.settings.privacy.comingSoonMessage
    );
  };

  const handleOpenTerms = () => {
    Alert.alert(
      strings.settings.privacy.comingSoonTitle,
      strings.settings.privacy.comingSoonMessage
    );
  };

  const handleOpenChangePassword = () => {
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setIsPasswordModalVisible(true);
  };

  const handleCloseChangePassword = () => {
    if (changePasswordMutation.isPending) return;
    setIsPasswordModalVisible(false);
  };

  const handleSavePassword = async () => {
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError(strings.settings.changePassword.errorTooShort);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(strings.settings.changePassword.errorMismatch);
      return;
    }

    try {
      await changePasswordMutation.mutateAsync(newPassword);
      setIsPasswordModalVisible(false);
      Alert.alert(
        strings.settings.changePassword.title,
        strings.settings.changePassword.success
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.auth.errors.generic;
      setPasswordError(msg);
    }
  };

  const handleLogOut = () => {
    const title = strings.profile.logOutDialog.title;
    const message = strings.profile.logOutDialog.message;

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) {
        void logOut();
      }
    } else {
      Alert.alert(title, message, [
        {
          text: strings.profile.logOutDialog.cancel,
          style: 'cancel',
        },
        {
          text: strings.profile.logOutDialog.confirm,
          style: 'destructive',
          onPress: () => {
            void logOut();
          },
        },
      ]);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Safe Area Header */}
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
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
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
          {strings.settings.title}
        </Text>

        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.md,
            paddingBottom: insets.bottom + 40,
            paddingTop: spacing.lg,
          },
        ]}
      >
        {/* SECTION 1: ACCOUNT */}
        <Text
          style={[
            styles.sectionHeading,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {strings.settings.sections.account.toUpperCase()}
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          {/* Email row (read-only) */}
          <View
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.account.email}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.rowValue,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  maxWidth: 200,
                },
              ]}
            >
              {user?.email || '—'}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Account Type row (read-only) */}
          <View
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="person-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.account.accountType}
              </Text>
            </View>
            <Text
              style={[
                styles.rowValue,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {roleLabel}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Change Password row */}
          <TouchableOpacity
            onPress={handleOpenChangePassword}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.account.changePassword}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="key-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.account.changePassword}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Account notices row */}
          <TouchableOpacity
            onPress={() => router.push('/settings/notices' as Href)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.moderation.notices.settingsRowTitle}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.moderation.notices.settingsRowTitle}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {(unreadNoticesCount ?? 0) > 0 && (
                <View
                  style={{
                    backgroundColor: colors.danger,
                    borderRadius: radius.full,
                    minWidth: 18,
                    height: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 4,
                    marginRight: 6,
                  }}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontFamily: typography.fontFamily.bold,
                      fontSize: 10,
                      lineHeight: 12,
                    }}
                  >
                    {unreadNoticesCount}
                  </Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        </View>

        {/* SECTION 2: PREFERENCES */}
        <Text
          style={[
            styles.sectionHeading,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {strings.settings.sections.preferences.toUpperCase()}
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          {/* Appearance preference */}
          <View style={{ padding: spacing.md }}>
            <View style={[styles.row, { marginBottom: spacing.sm }]}>
              <View style={styles.rowLeft}>
                <Ionicons
                  name="color-palette-outline"
                  size={20}
                  color={colors.primary}
                  style={{ marginRight: spacing.sm }}
                />
                <Text
                  style={[
                    styles.rowLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.settings.preferences.appearance}
                </Text>
              </View>
            </View>

            <SegmentedControl<ThemePreference>
              options={[
                {
                  value: 'system',
                  label: strings.settings.preferences.appearanceOptions.system,
                },
                {
                  value: 'light',
                  label: strings.settings.preferences.appearanceOptions.light,
                },
                {
                  value: 'dark',
                  label: strings.settings.preferences.appearanceOptions.dark,
                },
              ]}
              selected={preference}
              onChange={pref => void setPreference(pref)}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Clear Recent Searches */}
          <TouchableOpacity
            onPress={handleClearRecents}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.preferences.clearRecentSearches}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="trash-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.preferences.clearRecentSearches}
              </Text>
            </View>

            {recentsCleared ? (
              <Text
                style={[
                  styles.successInline,
                  {
                    color: colors.success,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.settings.preferences.clearRecentSearchesSuccess}
              </Text>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        </View>

        {/* SECTION 3: PRIVACY */}
        <Text
          style={[
            styles.sectionHeading,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {strings.settings.sections.privacy.toUpperCase()}
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          {/* Location permission row */}
          <TouchableOpacity
            onPress={handleOpenLocationSettings}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.privacy.locationPermission}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <View style={styles.rowLeft}>
                <Ionicons
                  name="location-outline"
                  size={20}
                  color={colors.primary}
                  style={{ marginRight: spacing.sm }}
                />
                <Text
                  style={[
                    styles.rowLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.settings.privacy.locationPermission}
                </Text>
              </View>
              <Text
                style={[
                  styles.rowSubtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginLeft: 28,
                    marginTop: 2,
                  },
                ]}
              >
                {strings.settings.privacy.locationPermissionSubtitle}
              </Text>
            </View>

            <Ionicons name="open-outline" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Blocked accounts */}
          <TouchableOpacity
            onPress={() => router.push('/settings/blocked' as Href)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.blockedAccounts}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="ban-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.chat.blockedAccounts}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Privacy Policy */}
          <TouchableOpacity
            onPress={handleOpenPolicy}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.privacy.privacyPolicy}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="shield-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.privacy.privacyPolicy}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Terms of Use */}
          <TouchableOpacity
            onPress={handleOpenTerms}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.privacy.termsOfUse}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="document-text-outline"
                size={20}
                color={colors.textMuted}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.privacy.termsOfUse}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* SECTION 4: ABOUT */}
        <Text
          style={[
            styles.sectionHeading,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {strings.settings.sections.about.toUpperCase()}
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          <View style={styles.aboutRow}>
            <View>
              <Text
                style={[
                  styles.appName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {appConfig.appName}
              </Text>
              <Text
                style={[
                  styles.appTagline,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  },
                ]}
              >
                {appConfig.tagline}
              </Text>
            </View>
            <View
              style={[
                styles.versionBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.versionText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                v{appVersion}
              </Text>
            </View>
          </View>
        </View>

        {/* LOG OUT BUTTON */}
        <View style={{ marginBottom: spacing.xl }}>
          <Button
            title={strings.settings.logOut}
            onPress={handleLogOut}
            variant="outline"
            leftIcon={<Ionicons name="log-out-outline" size={20} color={colors.text} />}
            textStyle={{ color: colors.text }}
            style={{ borderColor: colors.border }}
          />
        </View>

        {/* SECTION 5: DANGER ZONE */}
        <Text
          style={[
            styles.sectionHeading,
            {
              color: colors.danger,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
              marginLeft: spacing.xs,
            },
          ]}
        >
          {strings.settings.sections.dangerZone.toUpperCase()}
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.danger,
              borderRadius: radius.md,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => router.push('/settings/delete-account' as Href)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={strings.settings.deleteAccount.title}
            style={[
              styles.row,
              {
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <Ionicons
                name="warning-outline"
                size={20}
                color={colors.danger}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.rowLabel,
                  {
                    color: colors.danger,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.settings.deleteAccount.title}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* CHANGE PASSWORD MODAL */}
      <Modal
        visible={isPasswordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseChangePassword}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.lg,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text
                style={[
                  styles.modalTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                  },
                ]}
              >
                {strings.settings.changePassword.title}
              </Text>
              <TouchableOpacity
                onPress={handleCloseChangePassword}
                disabled={changePasswordMutation.isPending}
                style={{ padding: spacing.xs }}
              >
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {passwordError ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.danger,
                    borderRadius: radius.sm,
                    padding: spacing.sm,
                    marginTop: spacing.sm,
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
                  {passwordError}
                </Text>
              </View>
            ) : null}

            <View style={{ marginTop: spacing.md }}>
              <TextField
                label={strings.settings.changePassword.newPasswordLabel}
                placeholder={strings.settings.changePassword.newPasswordPlaceholder}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                editable={!changePasswordMutation.isPending}
              />
            </View>

            <View style={{ marginTop: spacing.sm }}>
              <TextField
                label={strings.settings.changePassword.confirmPasswordLabel}
                placeholder={strings.settings.changePassword.confirmPasswordPlaceholder}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!changePasswordMutation.isPending}
              />
            </View>

            <View style={[styles.modalActions, { marginTop: spacing.lg }]}>
              <Button
                title={strings.common.cancel}
                onPress={handleCloseChangePassword}
                variant="outline"
                disabled={changePasswordMutation.isPending}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title={
                  changePasswordMutation.isPending
                    ? strings.settings.changePassword.updating
                    : strings.settings.changePassword.updateButton
                }
                onPress={handleSavePassword}
                disabled={
                  changePasswordMutation.isPending ||
                  newPassword.length < 8 ||
                  newPassword !== confirmPassword
                }
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  sectionHeading: {
    letterSpacing: 0.8,
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {},
  rowSubtitle: {},
  rowValue: {},
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44,
  },
  successInline: {},
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appName: {},
  appTagline: {},
  versionBadge: {
    borderWidth: 1,
  },
  versionText: {},
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {},
  errorBanner: {
    borderWidth: 1,
  },
  errorText: {},
  modalActions: {
    flexDirection: 'row',
  },
});
