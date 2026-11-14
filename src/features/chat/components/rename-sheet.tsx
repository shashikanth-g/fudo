import React, { memo, useCallback, useEffect, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

interface RenameSheetProps {
  visible: boolean;
  initialTitle: string;
  onClose: () => void;
  onSave: (newTitle: string) => Promise<void>;
  isSaving: boolean;
}

export const RenameSheet = memo(function RenameSheet({
  visible,
  initialTitle,
  onClose,
  onSave,
  isSaving,
}: RenameSheetProps) {
  const { colors, typography, spacing, radius } = useTheme();
  const [title, setTitle] = useState(initialTitle);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setTitle(initialTitle);
      setErrorText(null);
    }
  }, [visible, initialTitle]);

  const handleSave = useCallback(async () => {
    const trimmed = title.trim();
    if (!trimmed || trimmed.length < 1 || trimmed.length > 60) {
      setErrorText(strings.chat.errors.groupNameRequired);
      return;
    }
    setErrorText(null);
    try {
      await onSave(trimmed);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.chat.errors.generic;
      setErrorText(msg);
    }
  }, [title, onSave, onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.keyboardContainer}
            >
              <View
                style={[
                  styles.sheetContainer,
                  {
                    backgroundColor: colors.surface,
                    borderTopLeftRadius: radius.lg,
                    borderTopRightRadius: radius.lg,
                    padding: spacing.lg,
                  },
                ]}
              >
                {/* Header */}
                <View style={styles.header}>
                  <Text
                    style={[
                      styles.headerTitle,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.bold,
                        fontSize: typography.sizes.lg,
                      },
                    ]}
                  >
                    {strings.chat.renameGroupTitle}
                  </Text>
                  <TouchableOpacity
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={strings.common.close}
                    style={{ padding: spacing.xs }}
                  >
                    <Ionicons name="close" size={24} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Text Input */}
                <TextInput
                  value={title}
                  onChangeText={t => {
                    setTitle(t);
                    if (errorText) setErrorText(null);
                  }}
                  placeholder={strings.chat.renameGroupPlaceholder}
                  placeholderTextColor={colors.textMuted}
                  maxLength={60}
                  autoFocus
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: errorText ? colors.danger : colors.border,
                      borderRadius: radius.md,
                      color: colors.text,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.base,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm + 2,
                      marginTop: spacing.md,
                    },
                  ]}
                />

                <View style={styles.metaRow}>
                  {Boolean(errorText) ? (
                    <Text
                      style={[
                        styles.errorText,
                        {
                          color: colors.danger,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs,
                          flex: 1,
                        },
                      ]}
                    >
                      {errorText}
                    </Text>
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}
                  <Text
                    style={[
                      styles.counter,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {title.length}/60
                  </Text>
                </View>

                {/* Actions */}
                <View style={[styles.actionRow, { marginTop: spacing.lg }]}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={onClose}
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderRadius: radius.full,
                        marginRight: spacing.md,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {strings.common.cancel}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleSave}
                    disabled={isSaving || !title.trim()}
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: colors.primary,
                        borderRadius: radius.full,
                        opacity: isSaving || !title.trim() ? 0.6 : 1,
                      },
                    ]}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text
                        style={[
                          styles.actionBtnText,
                          {
                            color: '#FFFFFF',
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.sm,
                          },
                        ]}
                      >
                        {strings.chat.renameGroupAction}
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
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  keyboardContainer: {
    width: '100%',
  },
  sheetContainer: {
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {},
  input: {
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  errorText: {},
  counter: {},
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {},
});

