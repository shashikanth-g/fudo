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
import { useResolveAppeal } from '../hooks';
import { AdminAppealItem } from '../types';
import { formatNoticeDate } from '../utils/format-date';

interface AppealDetailSheetProps {
  visible: boolean;
  appeal: AdminAppealItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const AppealDetailSheet = memo(function AppealDetailSheet({
  visible,
  appeal,
  onClose,
  onSuccess,
}: AppealDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();

  const resolveMutation = useResolveAppeal();

  const [decisionMode, setDecisionMode] = useState<'upheld' | 'overturned' | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setDecisionMode(null);
      setResolutionNote('');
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

  const handleConfirmDecision = useCallback(async () => {
    if (!appeal || !decisionMode) return;

    const trimmed = resolutionNote.trim();
    if (trimmed.length < 3) {
      Alert.alert(
        strings.common?.error ?? 'Error',
        strings.moderation.admin.noteRequiredError
      );
      return;
    }

    const title =
      decisionMode === 'overturned'
        ? strings.moderation.admin.overturnConfirmTitle
        : strings.moderation.admin.upholdConfirmTitle;
    const message =
      decisionMode === 'overturned'
        ? strings.moderation.admin.overturnConfirmMessage
        : strings.moderation.admin.upholdConfirmMessage;

    Alert.alert(title, message, [
      { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
      {
        text: strings.common?.ok ?? 'Confirm',
        style: decisionMode === 'overturned' ? 'default' : 'destructive',
        onPress: async () => {
          try {
            await resolveMutation.mutateAsync({
              appealId: appeal.appeal_id,
              decision: decisionMode,
              note: trimmed,
            });

            Alert.alert(
              strings.common?.ok ?? 'Success',
              strings.moderation.admin.appealResolvedSuccess
            );
            onSuccess();
            onClose();
          } catch (err) {
            Alert.alert(
              strings.common?.error ?? 'Error',
              err instanceof Error ? err.message : strings.moderation.errors.generic
            );
          }
        },
      },
    ]);
  }, [appeal, decisionMode, resolutionNote, resolveMutation, onSuccess, onClose]);

  if (!visible || !appeal) return null;

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

  const formattedDate = formatNoticeDate(appeal.created_at);
  const isOpen = appeal.status === 'open';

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
                {strings.moderation.admin.appealDetailTitle}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                }}
              >
                {strings.moderation.admin.appealFromUser.replace(
                  '{username}',
                  appeal.username || 'user'
                )}
                {' • '}
                {formattedDate}
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              disabled={resolveMutation.isPending}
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
            {/* Moderation Action & Target Info */}
            <View
              style={[
                styles.infoCard,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: 2,
                }}
              >
                {strings.moderation.admin.originalAction
                  .replace('{action}', appeal.action)
                  .replace('{target}', appeal.target_type)}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                }}
              >
                {strings.moderation.admin.originalReason.replace(
                  '{reason}',
                  appeal.reason
                )}
              </Text>

              {appeal.target_summary ? (
                <View
                  style={[
                    styles.quoteBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                      padding: spacing.sm,
                      marginTop: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.xs,
                      marginBottom: 2,
                    }}
                  >
                    {strings.moderation.admin.contentSnapshot}:
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      lineHeight: typography.lineHeights.xs,
                    }}
                  >
                    {appeal.target_summary}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Appeal Message */}
            <View
              style={[
                styles.messageCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginBottom: spacing.md,
                },
              ]}
            >
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                  textTransform: 'uppercase',
                  marginBottom: 6,
                }}
              >
                {strings.moderation.admin.appealMessage}
              </Text>
              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  lineHeight: typography.lineHeights.sm,
                }}
              >
                {appeal.message}
              </Text>
            </View>

            {/* Resolved Decision (if not open) */}
            {!isOpen && (
              <View
                style={[
                  styles.resolvedCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.xs,
                    textTransform: 'uppercase',
                    marginBottom: 4,
                  }}
                >
                  {strings.moderation.admin.adminDecision}
                </Text>
                <Text
                  style={{
                    color:
                      appeal.status === 'overturned' ? colors.success : colors.danger,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                    marginBottom: 4,
                    textTransform: 'capitalize',
                  }}
                >
                  {appeal.status}
                </Text>
                {appeal.admin_note ? (
                  <Text
                    style={{
                      color: colors.text,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.sm,
                    }}
                  >
                    {appeal.admin_note}
                  </Text>
                ) : null}
              </View>
            )}

            {/* Decision Input Flow (when open) */}
            {isOpen && (
              <View style={styles.actionsContainer}>
                {!decisionMode ? (
                  <View style={styles.buttonRow}>
                    <View style={{ flex: 1, marginRight: spacing.xs }}>
                      <Button
                        title={strings.moderation.admin.upholdButton}
                        onPress={() => setDecisionMode('upheld')}
                        variant="primary"
                        style={{ backgroundColor: colors.danger }}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.xs }}>
                      <Button
                        title={strings.moderation.admin.overturnButton}
                        onPress={() => setDecisionMode('overturned')}
                        variant="primary"
                      />
                    </View>
                  </View>
                ) : (
                  <View>
                    <View style={styles.decisionHeader}>
                      <Text
                        style={{
                          color:
                            decisionMode === 'overturned'
                              ? colors.success
                              : colors.danger,
                          fontFamily: typography.fontFamily.bold,
                          fontSize: typography.sizes.base,
                        }}
                      >
                        {decisionMode === 'overturned'
                          ? strings.moderation.admin.overturnButton
                          : strings.moderation.admin.upholdButton}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setDecisionMode(null)}
                        style={{ padding: spacing.xs }}
                      >
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          }}
                        >
                          Change
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Text
                      style={{
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginBottom: 6,
                      }}
                    >
                      {decisionMode === 'overturned'
                        ? strings.moderation.admin.overturnConfirmMessage
                        : 'Explain why the original moderation action is upheld:'}
                    </Text>

                    <TextInput
                      value={resolutionNote}
                      onChangeText={setResolutionNote}
                      placeholder={strings.moderation.admin.resolutionNotePlaceholder}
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
                          marginBottom: spacing.md,
                        },
                      ]}
                    />

                    <Button
                      title={`Confirm ${
                        decisionMode === 'overturned' ? 'Overturn' : 'Uphold'
                      }`}
                      onPress={handleConfirmDecision}
                      loading={resolveMutation.isPending}
                      disabled={
                        resolveMutation.isPending || resolutionNote.trim().length < 3
                      }
                      variant="primary"
                      style={
                        decisionMode === 'upheld'
                          ? { backgroundColor: colors.danger }
                          : undefined
                      }
                    />
                  </View>
                )}
              </View>
            )}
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
  infoCard: {
    borderWidth: 1,
  },
  quoteBox: {
    borderWidth: 1,
  },
  messageCard: {
    borderWidth: 1,
  },
  resolvedCard: {
    borderWidth: 1,
  },
  actionsContainer: {
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  decisionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  textArea: {
    borderWidth: 1,
    height: 90,
    textAlignVertical: 'top',
  },
});
