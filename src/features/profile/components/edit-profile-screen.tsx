import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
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
import { Avatar, TextField } from '@/components';
import { strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { deleteAvatarImage, pickSingleImage, takePhoto, uploadAvatarImage } from '@/lib/media';
import { useTheme } from '@/theme';
import { useUpdateProfile } from '../hooks';

export const EditProfileScreen = memo(function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();
  const { data: profile, isLoading: isProfileLoading } = useProfile();
  const updateProfileMutation = useUpdateProfile();

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [avatarUri, setAvatarUri] = useState<string | null>(profile?.avatar_url ?? null);
  const [isAvatarChanged, setIsAvatarChanged] = useState(false);
  const [isAvatarRemoved, setIsAvatarRemoved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync state if initial profile loads late
  React.useEffect(() => {
    if (profile && !isAvatarChanged) {
      setDisplayName(prev => (prev === '' ? (profile.display_name ?? '') : prev));
      setUsername(prev => (prev === '' ? profile.username : prev));
      setBio(prev => (prev === '' ? (profile.bio ?? '') : prev));
      setAvatarUri(profile.avatar_url);
    }
  }, [profile, isAvatarChanged]);

  const cleanDisplayName = displayName.trim();
  const cleanUsername = username.trim().toLowerCase();
  const cleanBio = bio.trim();

  const isDisplayNameValid = cleanDisplayName.length >= 1 && cleanDisplayName.length <= 50;
  const isUsernameValid = /^[a-z0-9_.]{3,30}$/.test(cleanUsername);
  const isBioValid = cleanBio.length <= 200;

  const initialDisplayName = profile?.display_name ?? '';
  const initialUsername = profile?.username ?? '';
  const initialBio = profile?.bio ?? '';

  const hasChanges =
    cleanDisplayName !== initialDisplayName ||
    cleanUsername !== initialUsername ||
    cleanBio !== initialBio ||
    isAvatarChanged;

  const canSave = hasChanges && isDisplayNameValid && isUsernameValid && isBioValid && !isSaving;

  const handlePickLibrary = async () => {
    const uri = await pickSingleImage();
    if (uri) {
      setAvatarUri(uri);
      setIsAvatarChanged(true);
      setIsAvatarRemoved(false);
    }
  };

  const handleTakePhoto = async () => {
    const uri = await takePhoto();
    if (uri) {
      setAvatarUri(uri);
      setIsAvatarChanged(true);
      setIsAvatarRemoved(false);
    }
  };

  const handleRemovePhoto = () => {
    setAvatarUri(null);
    setIsAvatarChanged(true);
    setIsAvatarRemoved(true);
  };

  const handlePhotoOptions = () => {
    if (Platform.OS === 'web') {
      const choice = window.prompt(
        '1 = Choose from Library, 2 = Remove photo',
        '1'
      );
      if (choice === '1') void handlePickLibrary();
      if (choice === '2') handleRemovePhoto();
      return;
    }

    const options: { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress: () => void }[] = [
      {
        text: strings.editProfile.chooseFromLibrary,
        onPress: () => {
          void handlePickLibrary();
        },
      },
      {
        text: strings.editProfile.takePhoto,
        onPress: () => {
          void handleTakePhoto();
        },
      },
    ];

    if (avatarUri) {
      options.push({
        text: strings.editProfile.removePhoto,
        style: 'destructive',
        onPress: handleRemovePhoto,
      });
    }

    options.push({
      text: strings.common.cancel,
      style: 'cancel',
      onPress: () => {},
    });

    Alert.alert(strings.editProfile.changePhoto, undefined, options);
  };

  const handleDiscardCheck = useCallback(() => {
    if (!hasChanges) {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/profile' as Href);
      }
      return;
    }

    if (Platform.OS === 'web') {
      if (window.confirm(`${strings.editProfile.discardDialog.title}\n${strings.editProfile.discardDialog.message}`)) {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/profile' as Href);
        }
      }
    } else {
      Alert.alert(
        strings.editProfile.discardDialog.title,
        strings.editProfile.discardDialog.message,
        [
          {
            text: strings.editProfile.discardDialog.keepEditing,
            style: 'cancel',
          },
          {
            text: strings.editProfile.discardDialog.discard,
            style: 'destructive',
            onPress: () => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)/profile' as Href);
              }
            },
          },
        ]
      );
    }
  }, [hasChanges, router]);

  const handleSave = async () => {
    if (!canSave || !user) return;

    setIsSaving(true);

    try {
      let finalAvatarUrl: string | null = profile?.avatar_url ?? null;

      // 1. Upload new avatar if changed
      if (isAvatarRemoved) {
        finalAvatarUrl = null;
      } else if (isAvatarChanged && avatarUri && avatarUri !== profile?.avatar_url) {
        finalAvatarUrl = await uploadAvatarImage(avatarUri, user.id);
      }

      // 2. Update profile in database
      await updateProfileMutation.mutateAsync({
        display_name: cleanDisplayName,
        username: cleanUsername,
        bio: cleanBio.length > 0 ? cleanBio : null,
        avatar_url: finalAvatarUrl,
      });

      // 3. Delete old avatar best-effort if changed/removed
      if (isAvatarChanged && profile?.avatar_url && profile.avatar_url !== finalAvatarUrl) {
        void deleteAvatarImage(profile.avatar_url);
      }

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/profile' as Href);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.auth.errors.generic;
      Alert.alert(strings.common.error, msg);
    } finally {
      setIsSaving(false);
    }
  };

  if (isProfileLoading || !profile) {
    return (
      <View
        style={[
          styles.loadingContainer,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const isOwner = profile.account_type === 'owner';
  const roleLabel = isOwner
    ? strings.profile.accountTypes.owner
    : strings.profile.accountTypes.user;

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
          onPress={handleDiscardCheck}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel={strings.common.cancel}
          style={[styles.headerButton, { padding: spacing.xs }]}
        >
          <Ionicons name="close" size={24} color={colors.text} />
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
          {strings.editProfile.title}
        </Text>

        <TouchableOpacity
          onPress={handleSave}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityLabel={strings.editProfile.save}
          style={[
            styles.saveButton,
            {
              backgroundColor: canSave ? colors.primary : colors.surfaceSubtle,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs + 2,
            },
          ]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={[
                styles.saveButtonText,
                {
                  color: canSave ? '#FFFFFF' : colors.textMuted,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.editProfile.save}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + 40,
            paddingTop: spacing.lg,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <Avatar
            url={avatarUri}
            name={displayName || username}
            size={96}
            style={styles.avatarLarge}
          />

          <TouchableOpacity
            onPress={handlePhotoOptions}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityLabel={strings.editProfile.changePhoto}
            style={[
              styles.changePhotoBtn,
              {
                borderColor: colors.border,
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                marginTop: spacing.md,
              },
            ]}
          >
            <Ionicons
              name="camera-outline"
              size={16}
              color={colors.primary}
              style={{ marginRight: spacing.xs }}
            />
            <Text
              style={[
                styles.changePhotoText,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.editProfile.changePhoto}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Display Name Field */}
        <View style={{ marginTop: spacing.xl }}>
          <TextField
            label={strings.editProfile.displayNameLabel}
            placeholder={strings.editProfile.displayNamePlaceholder}
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={50}
            autoCapitalize="words"
            editable={!isSaving}
            error={
              displayName.length > 50
                ? strings.editProfile.validation.displayNameTooLong
                : undefined
            }
          />
        </View>

        {/* Username Field */}
        <View style={{ marginTop: spacing.md }}>
          <TextField
            label={strings.editProfile.usernameLabel}
            placeholder={strings.editProfile.usernamePlaceholder}
            value={username}
            onChangeText={text => setUsername(text.toLowerCase().replace(/\s+/g, ''))}
            maxLength={30}
            autoCapitalize="none"
            editable={!isSaving}
            helperText={strings.editProfile.usernameHint}
            error={
              cleanUsername.length > 0 && !isUsernameValid
                ? strings.editProfile.validation.usernameInvalid
                : undefined
            }
          />
        </View>

        {/* Bio Field */}
        <View style={{ marginTop: spacing.md }}>
          <TextField
            label={strings.editProfile.bioLabel}
            placeholder={strings.editProfile.bioPlaceholder}
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={4}
            maxLength={200}
            editable={!isSaving}
            helperText={`${bio.length}/200`}
            error={
              bio.length > 200
                ? strings.editProfile.validation.bioTooLong
                : undefined
            }
          />
        </View>

        {/* Read-Only Account Type & Verification Card */}
        <View
          style={[
            styles.readOnlyCard,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginTop: spacing.xl,
            },
          ]}
        >
          <View style={styles.readOnlyRow}>
            <View>
              <Text
                style={[
                  styles.readOnlyLabel,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.editProfile.accountTypeLabel}
              </Text>
              <View style={styles.roleWithBadge}>
                <Text
                  style={[
                    styles.readOnlyValue,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                      marginTop: 2,
                    },
                  ]}
                >
                  {roleLabel}
                </Text>
                {profile.is_verified && (
                  <View
                    style={[
                      styles.verifiedBadge,
                      {
                        backgroundColor: colors.success,
                        borderRadius: 10,
                        marginLeft: spacing.xs,
                      },
                    ]}
                  >
                    <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                  </View>
                )}
              </View>
            </View>

            <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
          </View>

          <Text
            style={[
              styles.readOnlyNote,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.editProfile.accountTypeNote}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {},
  headerTitle: {},
  saveButton: {
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {},
  scrollContent: {},
  avatarSection: {
    alignItems: 'center',
    marginTop: 8,
  },
  avatarLarge: {
    borderWidth: 2,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  changePhotoText: {},
  readOnlyCard: {
    borderWidth: 1,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readOnlyLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  roleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readOnlyValue: {},
  verifiedBadge: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readOnlyNote: {
    fontStyle: 'italic',
  },
});
