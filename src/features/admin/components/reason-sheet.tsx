import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface ReasonSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  placeholder?: string;
  submitLabel?: string;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}

export function ReasonSheet({
  visible,
  title,
  subtitle,
  placeholder,
  submitLabel = strings.admin.reasonSheet.submit,
  isLoading = false,
  onClose,
  onSubmit,
}: ReasonSheetProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const [reason, setReason] = useState('');

  const trimmed = reason.trim();
  const isValid = trimmed.length >= 3;

  const handleSubmit = () => {
    if (!isValid || isLoading) return;
    onSubmit(trimmed);
  };

  const handleClose = () => {
    if (isLoading) return;
    setReason('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.keyboardView}
            >
              <View
                style={[
                  styles.sheetContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.lg,
                    padding: spacing.lg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.title,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.lg,
                    },
                  ]}
                >
                  {title}
                </Text>

                {subtitle && (
                  <Text
                    style={[
                      styles.subtitle,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                        marginTop: spacing.xs,
                      },
                    ]}
                  >
                    {subtitle}
                  </Text>
                )}

                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      marginTop: spacing.md,
                      padding: spacing.sm,
                    },
                  ]}
                >
                  <TextInput
                    multiline
                    numberOfLines={4}
                    value={reason}
                    onChangeText={setReason}
                    placeholder={
                      placeholder || strings.admin.placeReview.reasonPlaceholder
                    }
                    placeholderTextColor={colors.textMuted}
                    editable={!isLoading}
                    style={[
                      styles.input,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.charCount,
                      {
                        color: isValid ? colors.textMuted : colors.danger,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.xs,
                        marginTop: spacing.xs,
                      },
                    ]}
                  >
                    {trimmed.length < 3
                      ? strings.admin.reasonSheet.minCharsError
                      : `${trimmed.length} characters`}
                  </Text>
                </View>

                <View style={[styles.buttonsRow, { marginTop: spacing.lg }]}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleClose}
                    disabled={isLoading}
                    accessibilityRole="button"
                    accessibilityLabel={strings.admin.reasonSheet.cancel}
                    style={[
                      styles.button,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderRadius: radius.md,
                        marginRight: spacing.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cancelText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.admin.reasonSheet.cancel}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleSubmit}
                    disabled={!isValid || isLoading}
                    accessibilityRole="button"
                    accessibilityLabel={submitLabel}
                    style={[
                      styles.button,
                      {
                        backgroundColor: isValid && !isLoading ? colors.primary : colors.border,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text
                        style={[
                          styles.submitText,
                          {
                            color: '#FFFFFF',
                            fontFamily: typography.fontFamily.bold,
                            fontSize: typography.sizes.sm,
                          },
                        ]}
                      >
                        {submitLabel}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  keyboardView: {
    width: '100%',
  },
  sheetContainer: {
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {},
  subtitle: {},
  inputWrapper: {
    borderWidth: 1,
  },
  input: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  charCount: {
    textAlign: 'right',
  },
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {},
  submitText: {},
});
