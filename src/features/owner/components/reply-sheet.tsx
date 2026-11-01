import React, { memo, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { GetPlaceReviewsResult } from '@/types/database';

export interface ReplySheetProps {
  visible: boolean;
  review: GetPlaceReviewsResult | null;
  initialReplyBody?: string | null;
  onClose: () => void;
  onSubmit: (reviewId: string, body: string) => Promise<void>;
  isSubmitting: boolean;
}

export const ReplySheet = memo(function ReplySheet({
  visible,
  review,
  initialReplyBody,
  onClose,
  onSubmit,
  isSubmitting,
}: ReplySheetProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isEdit = Boolean(initialReplyBody);

  useEffect(() => {
    if (visible) {
      setBody(initialReplyBody ?? '');
      setError(null);
    }
  }, [visible, initialReplyBody]);

  const trimmedBody = body.trim();
  const isValid = trimmedBody.length >= 1 && trimmedBody.length <= 500;

  const handleClose = () => {
    if (isSubmitting) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!review) return;
    if (!isValid) {
      setError(strings.owner.manage.errors.replyLength);
      return;
    }
    setError(null);

    try {
      await onSubmit(review.id, trimmedBody);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(strings.owner.manage.errors.generic);
      }
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.backdropDismiss} onPress={handleClose} />

        <View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              padding: spacing.lg,
              borderTopColor: colors.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <Text
              style={[
                styles.sheetTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.lg,
                },
              ]}
            >
              {isEdit
                ? strings.owner.manage.reviews.replySheetTitleEdit
                : strings.owner.manage.reviews.replySheetTitleNew}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClose}
              disabled={isSubmitting}
              style={[styles.closeButton, { padding: spacing.xs }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Customer Review Quote Card */}
            {review ? (
              <View
                style={[
                  styles.quoteCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginTop: spacing.md,
                  },
                ]}
              >
                <View style={styles.quoteHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Avatar
                      url={review.avatar_url}
                      name={review.display_name || review.username}
                      size="sm"
                      style={{ marginRight: spacing.xs }}
                    />
                    <Text
                      style={[
                        styles.quoteAuthor,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      @{review.username}
                    </Text>
                  </View>
                  <View style={styles.quoteRating}>
                    <MaterialCommunityIcons
                      name="star"
                      size={14}
                      color={colors.primary}
                    />
                    <Text
                      style={[
                        styles.quoteRatingText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.xs,
                          marginLeft: 2,
                        },
                      ]}
                    >
                      {review.rating}
                    </Text>
                  </View>
                </View>

                {review.body ? (
                  <Text
                    style={[
                      styles.quoteBody,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginTop: spacing.xs,
                      },
                    ]}
                    numberOfLines={3}
                  >
                    {`"${review.body}"`}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Reply Input */}
            <View style={{ marginTop: spacing.md }}>
              <View style={styles.labelRow}>
                <Text
                  style={[
                    styles.inputLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.reviews.replyBodyLabel}
                </Text>
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color:
                        trimmedBody.length > 500
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {trimmedBody.length}/500
                </Text>
              </View>

              <TextInput
                value={body}
                onChangeText={text => {
                  setBody(text);
                  if (error) setError(null);
                }}
                placeholder={strings.owner.manage.reviews.replyBodyPlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={500}
                multiline
                numberOfLines={4}
                editable={!isSubmitting}
                style={[
                  styles.multilineInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: error ? colors.danger : colors.border,
                    borderRadius: radius.md,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    padding: spacing.md,
                    marginTop: spacing.xs,
                  },
                ]}
              />

              {error ? (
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
                  {error}
                </Text>
              ) : null}
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSubmit}
              disabled={!isValid || isSubmitting}
              style={[
                styles.submitButton,
                {
                  backgroundColor: isValid && !isSubmitting ? colors.primary : colors.surfaceSubtle,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  marginTop: spacing.xl,
                  marginBottom: spacing.xl,
                },
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.submitButtonText,
                    {
                      color: isValid ? '#FFFFFF' : colors.textMuted,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {isEdit
                    ? strings.owner.manage.reviews.updateReplyButton
                    : strings.owner.manage.reviews.sendReplyButton}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetContent: {
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {},
  closeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: 44,
  },
  quoteCard: {
    borderWidth: 1,
  },
  quoteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quoteAuthor: {},
  quoteRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quoteRatingText: {},
  quoteBody: {
    fontStyle: 'italic',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: {},
  charCounter: {},
  multilineInput: {
    borderWidth: 1,
    minHeight: 110,
    textAlignVertical: 'top',
  },
  errorText: {},
  submitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  submitButtonText: {},
});
