import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import {
  useCreateReview,
  useDeleteReview,
  useUpdateReview,
} from '../hooks';
import { ReviewData } from '../types';
import { StarRatingInput } from './star-rating-input';

export interface ReviewFormProps {
  placeId: string;
  placeName: string;
  existingReview?: ReviewData | null;
  initialReview?: ReviewData | null;
  onSuccess?: () => void;
  onCancel?: () => void;
  onClose?: () => void;
}

const MAX_BODY_LENGTH = 1000;

export const ReviewForm = memo(function ReviewForm({
  placeId,
  placeName,
  existingReview,
  initialReview,
  onSuccess,
  onCancel,
  onClose,
}: ReviewFormProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const currentReview = existingReview ?? initialReview ?? null;
  const isEditing = Boolean(currentReview);

  const handleDismiss = useCallback(() => {
    if (onCancel) onCancel();
    else if (onClose) onClose();
  }, [onCancel, onClose]);

  const handleComplete = useCallback(() => {
    if (onSuccess) onSuccess();
    else if (onClose) onClose();
  }, [onSuccess, onClose]);

  // Form state
  const [rating, setRating] = useState<number>(currentReview?.rating ?? 0);
  const [taste, setTaste] = useState<number>(currentReview?.taste ?? 0);
  const [valueScore, setValueScore] = useState<number>(currentReview?.value ?? 0);
  const [hygiene, setHygiene] = useState<number>(currentReview?.hygiene ?? 0);
  const [body, setBody] = useState<string>(currentReview?.body ?? '');
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Mutations
  const createMutation = useCreateReview();
  const updateMutation = useUpdateReview();
  const deleteMutation = useDeleteReview(placeId);

  const isSubmitting =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  // Check if form has unsaved changes
  const isDirty = isEditing
    ? rating !== (currentReview?.rating ?? 0) ||
      taste !== (currentReview?.taste ?? 0) ||
      valueScore !== (currentReview?.value ?? 0) ||
      hygiene !== (currentReview?.hygiene ?? 0) ||
      body !== (currentReview?.body ?? '')
    : rating > 0 || taste > 0 || valueScore > 0 || hygiene > 0 || body.trim().length > 0;

  const handleClose = useCallback(() => {
    if (isDirty) {
      Alert.alert(
        strings.reviews.discardTitle,
        strings.reviews.discardMessage,
        [
          { text: strings.reviews.keepEditing, style: 'cancel' },
          {
            text: strings.reviews.discard,
            style: 'destructive',
            onPress: handleDismiss,
          },
        ]
      );
    } else {
      handleDismiss();
    }
  }, [isDirty, handleDismiss]);

  const handleSubmit = useCallback(async () => {
    if (rating === 0) return;

    setInlineError(null);

    try {
      if (isEditing && currentReview) {
        await updateMutation.mutateAsync({
          reviewId: currentReview.id,
          rating,
          taste: taste > 0 ? taste : null,
          value: valueScore > 0 ? valueScore : null,
          hygiene: hygiene > 0 ? hygiene : null,
          body: body.trim() || null,
        });
      } else {
        await createMutation.mutateAsync({
          placeId,
          rating,
          taste: taste > 0 ? taste : null,
          value: valueScore > 0 ? valueScore : null,
          hygiene: hygiene > 0 ? hygiene : null,
          body: body.trim() || null,
        });
      }
      handleComplete();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : strings.reviews.errors.genericError;
      setInlineError(msg);
    }
  }, [
    rating,
    isEditing,
    currentReview,
    updateMutation,
    createMutation,
    placeId,
    taste,
    valueScore,
    hygiene,
    body,
    handleComplete,
  ]);

  const handleDelete = useCallback(() => {
    if (!currentReview) return;

    Alert.alert(
      strings.reviews.deleteConfirmTitle,
      strings.reviews.deleteConfirmMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.reviews.deleteReview,
          style: 'destructive',
          onPress: async () => {
            setInlineError(null);
            try {
              await deleteMutation.mutateAsync(currentReview.id);
              handleComplete();
            } catch (err: unknown) {
              const msg =
                err instanceof Error
                  ? err.message
                  : strings.reviews.errors.genericDeleteError;
              setInlineError(msg);
            }
          },
        },
      ]
    );
  }, [currentReview, deleteMutation, handleComplete]);

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        {/* Header Bar */}
        <View
          style={[
            styles.headerBar,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel={strings.reviews.closeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.closeButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerTitleColumn}>
            <Text
              numberOfLines={1}
              style={[
                styles.modalTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {isEditing
                ? strings.reviews.modalTitleEdit
                : strings.reviews.modalTitleNew}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.placeNameSubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {placeName}
            </Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Scrollable Content */}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        >
          {/* Section 1: Overall Rating (Required) */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.lg,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                  textAlign: 'center',
                  marginBottom: spacing.md,
                },
              ]}
            >
              {strings.reviews.overallRatingRequired}
            </Text>

            <StarRatingInput
              value={rating}
              onChange={setRating}
              size={36}
              showRatingLabel
              style={{ paddingVertical: spacing.xs }}
            />
          </View>

          {/* Section 2: Optional Mini Category Ratings */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.md,
                marginBottom: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.cardSubtitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.md,
                },
              ]}
            >
              {strings.reviews.optionalCategoriesTitle}
            </Text>

            {/* Taste */}
            <View style={[styles.miniRow, { marginBottom: spacing.sm }]}>
              <Text
                style={[
                  styles.miniLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    flex: 1,
                  },
                ]}
              >
                {strings.reviews.tasteTitle}
              </Text>
              <StarRatingInput
                value={taste}
                onChange={setTaste}
                size={22}
                clearable
              />
            </View>

            {/* Value for money */}
            <View style={[styles.miniRow, { marginBottom: spacing.sm }]}>
              <Text
                style={[
                  styles.miniLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    flex: 1,
                  },
                ]}
              >
                {strings.reviews.valueTitle}
              </Text>
              <StarRatingInput
                value={valueScore}
                onChange={setValueScore}
                size={22}
                clearable
              />
            </View>

            {/* Hygiene */}
            <View style={styles.miniRow}>
              <Text
                style={[
                  styles.miniLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    flex: 1,
                  },
                ]}
              >
                {strings.reviews.hygieneTitle}
              </Text>
              <StarRatingInput
                value={hygiene}
                onChange={setHygiene}
                size={22}
                clearable
              />
            </View>
          </View>

          {/* Section 3: Review Text (Optional, max 1000) */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.md,
                marginBottom: spacing.md,
              },
            ]}
          >
            <View style={styles.textHeaderRow}>
              <Text
                style={[
                  styles.cardSubtitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.reviews.bodyTitle}
              </Text>
              <Text
                style={[
                  styles.counterText,
                  {
                    color:
                      body.length >= MAX_BODY_LENGTH
                        ? colors.danger
                        : colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {body.length}/{MAX_BODY_LENGTH}
              </Text>
            </View>

            <TextInput
              multiline
              numberOfLines={4}
              maxLength={MAX_BODY_LENGTH}
              placeholder={strings.reviews.bodyPlaceholder}
              placeholderTextColor={colors.textMuted}
              value={body}
              onChangeText={setBody}
              textAlignVertical="top"
              style={[
                styles.textArea,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  minHeight: 110,
                  marginTop: spacing.sm,
                },
              ]}
            />
          </View>

          {/* Inline Error Notice */}
          {inlineError ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.danger,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={colors.danger}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.errorText,
                  {
                    color: colors.danger,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                    flex: 1,
                  },
                ]}
              >
                {inlineError}
              </Text>
            </View>
          ) : null}

          {/* Submit Button */}
          <Button
            title={
              isEditing ? strings.reviews.saveChanges : strings.reviews.postReview
            }
            onPress={handleSubmit}
            disabled={rating === 0 || isSubmitting}
            loading={isSubmitting}
            style={{ marginBottom: spacing.md }}
          />

          {/* Delete Button (Editing only) */}
          {isEditing ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleDelete}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel={strings.reviews.deleteReview}
              style={[styles.deleteButton, { paddingVertical: spacing.sm }]}
            >
              {deleteMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <Text
                  style={[
                    styles.deleteButtonText,
                    {
                      color: colors.danger,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.reviews.deleteReview}
                </Text>
              )}
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleColumn: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  modalTitle: {},
  placeNameSubtitle: {
    marginTop: 2,
  },
  scrollContent: {
    paddingBottom: 36,
  },
  card: {
    borderWidth: 1,
  },
  cardTitle: {},
  cardSubtitle: {},
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniLabel: {},
  textHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterText: {},
  textArea: {
    borderWidth: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  errorText: {},
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    textAlign: 'center',
  },
});
