import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { useSubmitAppeal } from '../hooks';

interface AppealSheetProps {
  visible: boolean;
  noticeId: string | null;
  noticeTitle?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const AppealSheet = memo(function AppealSheet({
  visible,
  noticeId,
  noticeTitle,
  onClose,
  onSuccess,
}: AppealSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const [message, setMessage] = useState('');
  const submitMutation = useSubmitAppeal();

  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMessage('');
      Animated.timing(animValue, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(animValue, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, animValue]);

  const handleSubmit = useCallback(async () => {
    if (!noticeId) return;

    const trimmed = message.trim();
    if (trimmed.length < 10) {
      Alert.alert(
        strings.common?.error ?? 'Error',
        strings.moderation.errors.tellUsWhyLength
      );
      return;
    }

    try {
      await submitMutation.mutateAsync({
        noticeId,
        message: trimmed,
      });

      Alert.alert(
        strings.common?.ok ?? 'Success',
        strings.moderation.notices.appealSentSuccess
      );
      onSuccess();
      onClose();
    } catch (err) {
      Alert.alert(
        strings.common?.error ?? 'Error',
        err instanceof Error ? err.message : strings.moderation.errors.generic
      );
    }
  }, [noticeId, message, submitMutation, onSuccess, onClose]);

  if (!visible || !noticeId) return null;

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

  const canSubmit = message.trim().length >= 10 && message.length <= 500 && !submitMutation.isPending;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={[
            styles.backdrop,
            {
              backgroundColor: colors.scrim,
              opacity: animValue,
            },
          ]}
        />
      </TouchableWithoutFeedback>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: insets.bottom + spacing.md,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View style={{ flex: 1, marginRight: spacing.sm }}>
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.lg,
                  lineHeight: typography.lineHeights.lg,
                }}
              >
                {strings.moderation.notices.appealSheetTitle}
              </Text>
              {noticeTitle ? (
                <Text
                  numberOfLines={1}
                  style={{
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                    marginTop: 2,
                  }}
                >
                  {noticeTitle}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={onClose}
              disabled={submitMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel={strings.common?.close ?? 'Close'}
              style={{ padding: spacing.xs }}
            >
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { padding: spacing.md }]}
          >
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                lineHeight: typography.lineHeights.sm,
                marginBottom: spacing.sm,
              }}
            >
              {strings.moderation.notices.appealSheetSubtitle}
            </Text>

            <View style={styles.inputContainer}>
              <View style={styles.counterRow}>
                <Text
                  style={{
                    color:
                      message.length > 500
                        ? colors.danger
                        : message.trim().length < 10 && message.length > 0
                        ? colors.danger
                        : colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.xs,
                  }}
                >
                  {message.length}/500 (min 10)
                </Text>
              </View>

              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder={strings.moderation.notices.appealPlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={500}
                multiline
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.sm,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    padding: spacing.sm,
                  },
                ]}
              />
            </View>

            <View style={{ marginTop: spacing.md }}>
              <Button
                title={strings.moderation.notices.sendAppeal}
                onPress={handleSubmit}
                loading={submitMutation.isPending}
                disabled={!canSubmit}
                variant="primary"
              />
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  keyboardContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopWidth: 1,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  content: {
    paddingBottom: 16,
  },
  inputContainer: {
    marginBottom: 8,
  },
  counterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  textArea: {
    borderWidth: 1,
    height: 120,
    textAlignVertical: 'top',
  },
});
