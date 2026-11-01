import React, { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, TextField } from '@/components';
import { strings } from '@/config';
import { usePlaceDetails } from '@/features/places/hooks';
import { useTheme } from '@/theme';
import { useClaimPlace } from '../hooks';

export interface ClaimPlaceScreenProps {
  placeId: string;
}

export function ClaimPlaceScreen({ placeId }: ClaimPlaceScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { data: place, isLoading: isPlaceLoading } = usePlaceDetails(placeId);
  const claimPlaceMutation = useClaimPlace();

  const [note, setNote] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    const trimmedNote = note.trim();
    const trimmedPhone = contactPhone.trim();

    let hasError = false;

    if (trimmedNote.length < 10) {
      setNoteError(strings.claimPlace.errors.noteTooShort);
      hasError = true;
    } else if (trimmedNote.length > 500) {
      setNoteError(strings.claimPlace.errors.noteTooLong);
      hasError = true;
    } else {
      setNoteError(null);
    }

    if (trimmedPhone.length > 20) {
      setPhoneError(strings.claimPlace.errors.phoneTooLong);
      hasError = true;
    } else {
      setPhoneError(null);
    }

    if (hasError) return;

    setIsSubmitting(true);

    try {
      await claimPlaceMutation.mutateAsync({
        p_place_id: placeId,
        p_note: trimmedNote,
        p_contact_phone: trimmedPhone || null,
      });

      setIsSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.claimPlace.errors.generic;
      Alert.alert(strings.common.error, msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Success view
  if (isSuccess) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: spacing.xl, paddingTop: Math.max(insets.top, spacing.xl) }]}>
        <View style={styles.successCenter}>
          <View
            style={[
              styles.successCircle,
              {
                backgroundColor: colors.primaryMuted,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="checkmark-circle" size={54} color={colors.primary} />
          </View>

          <Text
            style={[
              styles.successTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xxl,
                marginTop: spacing.lg,
              },
            ]}
          >
            {strings.claimPlace.successTitle}
          </Text>

          <Text
            style={[
              styles.successMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.base,
                lineHeight: typography.lineHeights.base,
                textAlign: 'center',
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.claimPlace.successMessage}
          </Text>

          <View style={[styles.successActions, { marginTop: spacing.xxl }]}>
            <Button
              title={strings.claimPlace.viewMyClaims}
              onPress={() => router.replace('/my-places' as Href)}
              variant="primary"
              style={{ marginBottom: spacing.md }}
            />
            <Button
              title={strings.claimPlace.closeButton}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
              variant="outline"
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Header Bar */}
      <View
        style={[
          styles.headerBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as Href))}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.claimPlace.title}
        </Text>

        <View style={{ width: 24 }} />
      </View>

      {/* Content Form */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
      >
        {isPlaceLoading ? (
          <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: spacing.lg }} />
        ) : (
          <Text
            style={[
              styles.subtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginBottom: spacing.lg,
              },
            ]}
          >
            {strings.claimPlace.subtitle.replace('{name}', place?.name ?? 'this place')}
          </Text>
        )}

        {/* Note input (required, >= 10 chars) */}
        <TextField
          label={strings.claimPlace.noteLabel}
          placeholder={strings.claimPlace.notePlaceholder}
          value={note}
          maxLength={500}
          multiline
          numberOfLines={4}
          onChangeText={val => {
            setNote(val);
            if (noteError) setNoteError(null);
          }}
          error={noteError ?? undefined}
          helperText={
            noteError
              ? undefined
              : strings.claimPlace.noteCharCount.replace(
                  '{current}',
                  note.length.toString()
                )
          }
          containerStyle={{ marginBottom: spacing.lg }}
        />

        {/* Contact Phone (optional) */}
        <TextField
          label={strings.claimPlace.phoneLabel}
          placeholder={strings.claimPlace.phonePlaceholder}
          value={contactPhone}
          maxLength={20}
          keyboardType="phone-pad"
          onChangeText={val => {
            setContactPhone(val);
            if (phoneError) setPhoneError(null);
          }}
          error={phoneError ?? undefined}
          containerStyle={{ marginBottom: spacing.xs }}
        />

        <Text
          style={[
            styles.privacyNote,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xl,
            },
          ]}
        >
          {strings.claimPlace.phonePrivacyNote}
        </Text>

        <Button
          title={
            isSubmitting
              ? strings.claimPlace.submitting
              : strings.claimPlace.submitButton
          }
          onPress={handleSubmit}
          variant="primary"
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    padding: 4,
  },
  headerTitle: {},
  scrollContent: {
    paddingBottom: 40,
  },
  subtitle: {},
  privacyNote: {
    marginTop: 2,
  },
  successCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCircle: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {},
  successMessage: {},
  successActions: {
    width: '100%',
    maxWidth: 320,
  },
});
