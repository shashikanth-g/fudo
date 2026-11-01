import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button, ScreenContainer } from '@/components';
import { strings } from '@/config';
import { useIsAdmin } from '@/features/admin';
import { useProfile, useSession } from '@/features/auth';
import { useMyOwnedPlaces } from '@/features/owner';
import { useTheme } from '@/theme';

export function ProfileScreen() {
  const router = useRouter();
  const { logOut } = useSession();
  const { data: profile, isLoading, isError, refetch } = useProfile();
  const { isAdmin, refetch: refetchIsAdmin } = useIsAdmin();
  const { data: ownedPlaces = [], refetch: refetchOwnedPlaces } = useMyOwnedPlaces();
  const { colors, spacing, radius, typography } = useTheme();

  React.useEffect(() => {
    refetchIsAdmin();
    refetchOwnedPlaces();
  }, [refetchIsAdmin, refetchOwnedPlaces]);

  const handleLogOut = () => {
    const title = strings.profile.logOutDialog.title;
    const message = strings.profile.logOutDialog.message;

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) {
        logOut();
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
          onPress: () => logOut(),
        },
      ]);
    }
  };


  if (isLoading) {
    return (
      <ScreenContainer scrollable={false} contentContainerStyle={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text
          style={[
            styles.statusMessage,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
              marginTop: spacing.md,
            },
          ]}
        >
          {strings.profile.loadingProfile}
        </Text>
      </ScreenContainer>
    );
  }

  if (isError || !profile) {
    return (
      <ScreenContainer scrollable={false} contentContainerStyle={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />
        <Text
          style={[
            styles.errorMessage,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
              marginTop: spacing.md,
            },
          ]}
        >
          {strings.profile.errorLoading}
        </Text>
        <Button
          title={strings.profile.retry}
          onPress={() => refetch()}
          variant="secondary"
          style={{ marginTop: spacing.lg }}
        />
      </ScreenContainer>
    );
  }

  const isOwner = profile.account_type === 'owner';
  const roleLabel = isOwner
    ? strings.profile.accountTypes.owner
    : strings.profile.accountTypes.user;

  return (
    <ScreenContainer contentContainerStyle={styles.container}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <Avatar
          url={profile.avatar_url}
          name={profile.display_name || profile.username}
          size="lg"
          style={{ marginBottom: spacing.sm }}
        />

        <View style={styles.nameRow}>
          <Text
            style={[
              styles.displayName,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
              },
            ]}
          >
            {profile.display_name || profile.username}
          </Text>

          {profile.is_verified ? (
            <View
              style={[styles.verifiedBadge, { backgroundColor: colors.success, borderRadius: 10 }]}
            >
              <Ionicons name="checkmark" size={12} color="#FFFFFF" />
            </View>
          ) : null}
        </View>

        <Text
          style={[
            styles.username,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
              marginTop: 2,
            },
          ]}
        >
          @{profile.username}
        </Text>

        <View
          style={[
            styles.rolePill,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.sm + 2,
              paddingVertical: spacing.xs,
              marginTop: spacing.sm,
            },
          ]}
        >
          <Text
            style={[
              styles.roleText,
              {
                color: colors.primary,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {roleLabel}
          </Text>
        </View>

        {profile.bio ? (
          <Text
            style={[
              styles.bio,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginTop: spacing.md,
              },
            ]}
          >
            {profile.bio}
          </Text>
        ) : (
          <Text
            style={[
              styles.bioPlaceholder,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.profile.emptyBio}
          </Text>
        )}

        {/* Profile Action Buttons: Edit Profile and Settings */}
        <View style={[styles.actionButtonsRow, { marginTop: spacing.md, gap: spacing.sm }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/edit-profile' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.profile.editProfileButton}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.xs + 2,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <Ionicons
              name="create-outline"
              size={16}
              color={colors.text}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.actionButtonText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.profile.editProfileButton}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/settings' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.profile.settingsRow}
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.xs + 2,
                paddingHorizontal: spacing.md,
              },
            ]}
          >
            <Ionicons
              name="settings-outline"
              size={16}
              color={colors.text}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.actionButtonText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.profile.settingsRow}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats Card */}
      <View
        style={[
          styles.statsCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingVertical: spacing.lg,
            paddingHorizontal: spacing.md,
            marginTop: spacing.xl,
          },
        ]}
      >
        <View style={styles.statColumn}>
          <Text
            style={[
              styles.statValue,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            0
          </Text>
          <Text
            style={[
              styles.statLabel,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {strings.profile.stats.posts}
          </Text>
        </View>

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <View style={styles.statColumn}>
          <Text
            style={[
              styles.statValue,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {profile.followers_count}
          </Text>
          <Text
            style={[
              styles.statLabel,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {strings.profile.stats.followers}
          </Text>
        </View>

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <View style={styles.statColumn}>
          <Text
            style={[
              styles.statValue,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {profile.following_count}
          </Text>
          <Text
            style={[
              styles.statLabel,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {strings.profile.stats.following}
          </Text>
        </View>

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <View style={styles.statColumn}>
          <Text
            style={[
              styles.statValue,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            0
          </Text>
          <Text
            style={[
              styles.statLabel,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: 2,
              },
            ]}
          >
            {strings.profile.stats.likes}
          </Text>
        </View>
      </View>

      {/* Places Management Menu */}
      <View
        style={[
          styles.menuCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            marginTop: spacing.lg,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.push('/my-places' as Href)}
          accessibilityRole="button"
          accessibilityLabel={strings.myPlaces.title}
          style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
        >
          <View style={styles.menuLeft}>
            <Ionicons
              name="storefront-outline"
              size={20}
              color={colors.primary}
              style={{ marginRight: spacing.sm }}
            />
            <Text
              style={[
                styles.menuTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.myPlaces.title}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />

        {isOwner ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/add-place' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.addPlace.title}
            style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
          >
            <View style={styles.menuLeft}>
              <Ionicons
                name="add-circle-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.menuTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.addPlace.title}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/suggest-place' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.suggestions.profileRowTitle}
            style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
          >
            <View style={styles.menuLeft}>
              <Ionicons
                name="bulb-outline"
                size={20}
                color={colors.primary}
                style={{ marginRight: spacing.sm }}
              />
              <Text
                style={[
                  styles.menuTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.suggestions.profileRowTitle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {ownedPlaces.length > 0 && (
          <>
            <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push('/owner' as Href)}
              accessibilityRole="button"
              accessibilityLabel={strings.profile.ownerTools}
              style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
            >
              <View style={styles.menuLeft}>
                <Ionicons
                  name="briefcase-outline"
                  size={20}
                  color={colors.primary}
                  style={{ marginRight: spacing.sm }}
                />
                <Text
                  style={[
                    styles.menuTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.profile.ownerTools}
                </Text>

                {/* Unreplied Reviews Badge or Owner Badge */}
                {ownedPlaces.reduce((sum, p) => sum + (p.unreplied_reviews || 0), 0) > 0 ? (
                  <View
                    style={[
                      styles.adminBadge,
                      {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.xs + 3,
                        paddingVertical: 1,
                        marginLeft: spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.adminBadgeText,
                        {
                          color: '#FFFFFF',
                          fontFamily: typography.fontFamily.bold,
                          fontSize: 10,
                        },
                      ]}
                    >
                      {ownedPlaces.reduce((sum, p) => sum + (p.unreplied_reviews || 0), 0)}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.adminBadge,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.xs + 3,
                        paddingVertical: 1,
                        marginLeft: spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.adminBadgeText,
                        {
                          color: colors.primary,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: 10,
                        },
                      ]}
                    >
                      {strings.owner.badge.toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </>
        )}

        {isAdmin && (
          <>
            <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push('/admin' as Href)}
              accessibilityRole="button"
              accessibilityLabel={strings.admin.profileRow}
              style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
            >
              <View style={styles.menuLeft}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={colors.primary}
                  style={{ marginRight: spacing.sm }}
                />
                <Text
                  style={[
                    styles.menuTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.admin.profileRow}
                </Text>
                <View
                  style={[
                    styles.adminBadge,
                    {
                      backgroundColor: colors.primaryMuted,
                      borderColor: colors.primary,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.xs + 3,
                      paddingVertical: 1,
                      marginLeft: spacing.xs,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.adminBadgeText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: 10,
                      },
                    ]}
                  >
                    {strings.admin.badge.toUpperCase()}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </>
        )}

        <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.push('/settings' as Href)}
          accessibilityRole="button"
          accessibilityLabel={strings.profile.settingsRow}
          style={[styles.menuRow, { paddingVertical: spacing.md, paddingHorizontal: spacing.md }]}
        >
          <View style={styles.menuLeft}>
            <Ionicons
              name="settings-outline"
              size={20}
              color={colors.primary}
              style={{ marginRight: spacing.sm }}
            />
            <Text
              style={[
                styles.menuTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.profile.settingsRow}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Log Out Action */}
      <View style={styles.logoutWrapper}>
        <Button
          title={strings.profile.logOutButton}
          onPress={handleLogOut}
          variant="outline"
          leftIcon={<Ionicons name="log-out-outline" size={20} color={colors.danger} />}
          textStyle={{ color: colors.danger }}
          style={{ borderColor: colors.danger }}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusMessage: {
    letterSpacing: 0.1,
  },
  errorMessage: {
    textAlign: 'center',
  },
  profileHeader: {
    alignItems: 'center',
    marginTop: 16,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  actionButtonText: {},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {},
  verifiedBadge: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: {},
  rolePill: {
    borderWidth: 1,
  },
  roleText: {
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  bio: {
    textAlign: 'center',
    maxWidth: 320,
  },
  bioPlaceholder: {
    fontStyle: 'italic',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
  },
  statColumn: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {},
  statLabel: {
    letterSpacing: 0.1,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
  logoutWrapper: {
    marginTop: 36,
  },
  menuCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuTitle: {},
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44,
  },
  adminBadge: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminBadgeText: {
    letterSpacing: 0.5,
  },
});
