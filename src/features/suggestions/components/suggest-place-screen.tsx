import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, TextField } from '@/components';
import { strings } from '@/config';
import { useMyRestriction } from '@/features/moderation';
import { useTheme } from '@/theme';
import { useSuggestPlace } from '../hooks/use-suggest-place';

export function SuggestPlaceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { checkRestrictedAction } = useMyRestriction();

  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; area?: string; note?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const suggestMutation = useSuggestPlace();

  const validate = (): boolean => {
    const errors: { name?: string; area?: string; note?: string } = {};
    const trimmedName = name.trim();
    const trimmedArea = area.trim();
    const trimmedNote = note.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errors.name = strings.suggestions.errors.nameRequired;
    }

    if (trimmedArea.length > 100) {
      errors.area = strings.suggestions.errors.areaTooLong;
    }

    if (trimmedNote.length > 300) {
      errors.note = strings.suggestions.errors.noteTooLong;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (checkRestrictedAction()) return;
    setSubmitError(null);
    if (!validate()) {
      return;
    }

    try {
      await suggestMutation.mutateAsync({
        p_name: name.trim(),
        p_area: area.trim() || null,
        p_note: note.trim() || null,
      });
      setIsSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.suggestions.errors.generic;
      setSubmitError(msg);
      // Keeps input on failure
    }
  };

  const handleReset = () => {
    setName('');
    setArea('');
    setNote('');
    setFieldErrors({});
    setSubmitError(null);
    setIsSuccess(false);
  };

  if (isSuccess) {
    return (
      <View
        style={[
          styles.screen,
          {
            backgroundColor: colors.background,
            padding: spacing.xl,
            paddingTop: Math.max(insets.top, spacing.xl),
          },
        ]}
      >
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
            {strings.suggestions.successTitle}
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
            {strings.suggestions.successMessage}
          </Text>

          <View style={[styles.successActions, { marginTop: spacing.xxl }]}>
            <Button
              title={strings.suggestions.backToExplore}
              onPress={() => router.replace('/(tabs)' as Href)}
              variant="primary"
              style={{ marginBottom: spacing.md }}
            />
            <Button
              title={strings.suggestions.sendAnother}
              onPress={handleReset}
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
      {/* Header */}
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
          style={styles.backButton}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.suggestions.title}
        </Text>

        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Name Input */}
        <TextField
          label={strings.suggestions.nameLabel}
          value={name}
          onChangeText={(val) => {
            setName(val);
            if (fieldErrors.name) {
              setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }
          }}
          placeholder={strings.suggestions.namePlaceholder}
          maxLength={80}
          error={fieldErrors.name}
          helperText={strings.suggestions.nameCharCount.replace(
            '{current}',
            String(name.length)
          )}
          containerStyle={{ marginBottom: spacing.md }}
        />

        {/* Area / Landmark Input */}
        <TextField
          label={strings.suggestions.areaLabel}
          value={area}
          onChangeText={(val) => {
            setArea(val);
            if (fieldErrors.area) {
              setFieldErrors((prev) => ({ ...prev, area: undefined }));
            }
          }}
          placeholder={strings.suggestions.areaPlaceholder}
          maxLength={100}
          error={fieldErrors.area}
          helperText={strings.suggestions.areaCharCount.replace(
            '{current}',
            String(area.length)
          )}
          containerStyle={{ marginBottom: spacing.md }}
        />

        {/* Note / Description Input with counter */}
        <View style={{ marginBottom: spacing.xl }}>
          <View style={styles.labelRow}>
            <Text
              style={[
                styles.label,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.suggestions.noteLabel}
            </Text>
            <Text
              style={[
                styles.counterText,
                {
                  color: note.length > 280 ? colors.danger : colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.suggestions.noteCharCount.replace('{current}', String(note.length))}
            </Text>
          </View>

          <TextInput
            value={note}
            onChangeText={(val) => {
              setNote(val);
              if (fieldErrors.note) {
                setFieldErrors((prev) => ({ ...prev, note: undefined }));
              }
            }}
            placeholder={strings.suggestions.notePlaceholder}
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={4}
            maxLength={300}
            style={[
              styles.textArea,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: fieldErrors.note ? colors.danger : colors.border,
                borderRadius: radius.md,
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.base,
                padding: spacing.md,
                textAlignVertical: 'top',
              },
            ]}
          />

          {fieldErrors.note ? (
            <Text
              style={[
                styles.errorText,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: spacing.xs,
                },
              ]}
            >
              {fieldErrors.note}
            </Text>
          ) : null}
        </View>

        {/* Submit Error Banner */}
        {submitError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.danger,
                borderRadius: radius.md,
                padding: spacing.md,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.errorBannerText,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  textAlign: 'center',
                },
              ]}
            >
              {submitError}
            </Text>
          </View>
        ) : null}

        {/* Submit Button */}
        <Button
          title={
            suggestMutation.isPending
              ? strings.suggestions.submitting
              : strings.suggestions.submitButton
          }
          onPress={handleSubmit}
          variant="primary"
          loading={suggestMutation.isPending}
          disabled={suggestMutation.isPending}
          style={{ marginTop: spacing.sm }}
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
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    textAlign: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {},
  counterText: {},
  textArea: {
    minHeight: 100,
    borderWidth: 1,
  },
  errorText: {},
  errorBanner: {
    borderWidth: 1,
  },
  errorBannerText: {},
  successCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCircle: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {},
  successMessage: {
    maxWidth: 280,
  },
  successActions: {
    width: '100%',
    maxWidth: 280,
  },
});
