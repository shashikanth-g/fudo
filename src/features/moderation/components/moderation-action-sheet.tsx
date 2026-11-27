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
import {
  useBanUser,
  useModerateContent,
  useSuspendUser,
  useWarnUser,
} from '../hooks';
import { ReportReason } from '../types';
import { ReasonPicker } from './reason-picker';

export type ModerationSheetMode =
  | 'hide'
  | 'remove'
  | 'delete_review'
  | 'warn'
  | 'suspend'
  | 'ban';

interface ModerationActionSheetProps {
  visible: boolean;
  mode: ModerationSheetMode | null;
  reportId: string;
  targetUserId?: string | null;
  initialReason: ReportReason | string;
  onClose: () => void;
  onSuccess: () => void;
}

const SUSPENSION_DAYS = [1, 3, 7, 30] as const;

export const ModerationActionSheet = memo(function ModerationActionSheet({
  visible,
  mode,
  reportId,
  targetUserId,
  initialReason,
  onClose,
  onSuccess,
}: ModerationActionSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();

  const moderateMutation = useModerateContent();
  const warnMutation = useWarnUser();
  const suspendMutation = useSuspendUser();
  const banMutation = useBanUser();

  const isUserAction = mode === 'warn' || mode === 'suspend' || mode === 'ban';

  const [selectedReason, setSelectedReason] = useState<ReportReason>(
    (initialReason as ReportReason) || 'other'
  );
  const [adminNote, setAdminNote] = useState('');
  const [userMessage, setUserMessage] = useState('');
  const [suspensionDays, setSuspensionDays] = useState<number>(3);
  const [hasManuallyEditedMessage, setHasManuallyEditedMessage] = useState(false);

  // Animated overlay
  const animValue = useRef(new Animated.Value(0)).current;

  // Reset state on open
  useEffect(() => {
    if (visible && mode) {
      const startReason = (initialReason as ReportReason) || 'other';
      setSelectedReason(startReason);
      setAdminNote('');
      const defaultMsg =
        strings.moderation.admin.reasons[startReason] ??
        strings.moderation.admin.reasons.other;
      setUserMessage(defaultMsg);
      setHasManuallyEditedMessage(false);
      setSuspensionDays(3);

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
  }, [visible, mode, initialReason, animValue]);

  const handleReasonChange = useCallback(
    (newReason: ReportReason) => {
      setSelectedReason(newReason);
      if (!hasManuallyEditedMessage && isUserAction) {
        const defaultMsg =
          strings.moderation.admin.reasons[newReason] ??
          strings.moderation.admin.reasons.other;
        setUserMessage(defaultMsg);
      }
    },
    [hasManuallyEditedMessage, isUserAction]
  );

  const isSubmitting =
    moderateMutation.isPending ||
    warnMutation.isPending ||
    suspendMutation.isPending ||
    banMutation.isPending;

  const handleSubmit = useCallback(async () => {
    if (!mode) return;

    try {
      if (mode === 'hide' || mode === 'remove' || mode === 'delete_review') {
        const action = mode === 'hide' ? 'hide' : 'remove';
        await moderateMutation.mutateAsync({
          reportId,
          action,
          reason: selectedReason,
          note: adminNote.trim() ? adminNote.trim() : null,
        });
        onSuccess();
        onClose();
        return;
      }

      if (!targetUserId) {
        Alert.alert(strings.common?.error ?? 'Error', 'Target user is required.');
        return;
      }

      const trimmedMsg = userMessage.trim();
      if (!trimmedMsg) {
        Alert.alert(
          strings.common?.error ?? 'Error',
          strings.moderation.errors.messageRequired
        );
        return;
      }

      if (mode === 'warn') {
        await warnMutation.mutateAsync({
          userId: targetUserId,
          reason: selectedReason,
          message: trimmedMsg,
          reportId,
        });
        onSuccess();
        onClose();
        return;
      }

      if (mode === 'suspend') {
        await suspendMutation.mutateAsync({
          userId: targetUserId,
          days: suspensionDays,
          reason: selectedReason,
          message: trimmedMsg,
          reportId,
        });
        onSuccess();
        onClose();
        return;
      }

      if (mode === 'ban') {
        Alert.alert(
          strings.moderation.admin.banConfirmTitle,
          strings.moderation.admin.banConfirmMessage,
          [
            { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
            {
              text: strings.moderation.admin.banConfirmAction,
              style: 'destructive',
              onPress: async () => {
                try {
                  await banMutation.mutateAsync({
                    userId: targetUserId,
                    reason: selectedReason,
                    message: trimmedMsg,
                    reportId,
                  });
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
          ]
        );
      }
    } catch (err) {
      Alert.alert(
        strings.common?.error ?? 'Error',
        err instanceof Error ? err.message : strings.moderation.errors.generic
      );
    }
  }, [
    mode,
    moderateMutation,
    warnMutation,
    suspendMutation,
    banMutation,
    reportId,
    selectedReason,
    adminNote,
    targetUserId,
    userMessage,
    suspensionDays,
    onSuccess,
    onClose,
  ]);

  if (!visible || !mode) return null;

  const getTitle = () => {
    switch (mode) {
      case 'hide':
        return 'Hide Content';
      case 'remove':
        return 'Remove Content';
      case 'delete_review':
        return strings.moderation.admin.deleteReview;
      case 'warn':
        return 'Warn User';
      case 'suspend':
        return 'Suspend User';
      case 'ban':
        return 'Permanently Ban User';
      default:
        return 'Moderate';
    }
  };

  const getConfirmLabel = () => {
    switch (mode) {
      case 'hide':
        return 'Confirm Hide';
      case 'remove':
        return 'Confirm Removal';
      case 'delete_review':
        return 'Delete Review';
      case 'warn':
        return 'Send Warning';
      case 'suspend':
        return `Suspend (${suspensionDays}d)`;
      case 'ban':
        return 'Ban Account';
      default:
        return 'Confirm';
    }
  };

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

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
            <Text
              style={{
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
                lineHeight: typography.lineHeights.lg,
              }}
            >
              {getTitle()}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              disabled={isSubmitting}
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
            {/* Warning line for delete review */}
            {mode === 'delete_review' && (
              <View
                style={[
                  styles.warningBox,
                  {
                    backgroundColor: colors.dangerChipBg,
                    borderColor: colors.dangerChipBorder,
                    borderRadius: radius.md,
                    padding: spacing.sm,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                <Ionicons name="alert-circle" size={18} color={colors.dangerChipText} />
                <Text
                  style={{
                    color: colors.dangerChipText,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                    marginLeft: spacing.xs,
                    flex: 1,
                  }}
                >
                  {strings.moderation.admin.deleteReviewWarning}
                </Text>
              </View>
            )}

            {/* Choose Reason */}
            <Text
              style={[
                styles.label,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.moderation.admin.selectReason}
            </Text>
            <View style={{ marginBottom: spacing.md }}>
              <ReasonPicker
                selectedReason={selectedReason}
                onSelectReason={handleReasonChange}
              />
            </View>

            {/* Suspension Duration selector */}
            {mode === 'suspend' && (
              <View style={{ marginBottom: spacing.md }}>
                <Text
                  style={[
                    styles.label,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                      marginBottom: spacing.xs,
                    },
                  ]}
                >
                  {strings.moderation.admin.suspensionDurationLabel}
                </Text>
                <View style={styles.daysRow}>
                  {SUSPENSION_DAYS.map(days => {
                    const isSelected = suspensionDays === days;
                    return (
                      <TouchableOpacity
                        key={days}
                        onPress={() => setSuspensionDays(days)}
                        activeOpacity={0.7}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`${days} days`}
                        style={[
                          styles.dayChip,
                          {
                            borderRadius: radius.full,
                            paddingHorizontal: spacing.md,
                            paddingVertical: spacing.xs,
                            backgroundColor: isSelected
                              ? colors.primary
                              : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: isSelected ? '#FFFFFF' : colors.text,
                            fontFamily: isSelected
                              ? typography.fontFamily.semiBold
                              : typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          }}
                        >
                          {days === 1
                            ? strings.moderation.admin.days1
                            : days === 3
                            ? strings.moderation.admin.days3
                            : days === 7
                            ? strings.moderation.admin.days7
                            : strings.moderation.admin.days30}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* User Notice Message (required for user actions) */}
            {isUserAction && (
              <View style={{ marginBottom: spacing.md }}>
                <View style={styles.labelRow}>
                  <Text
                    style={[
                      styles.label,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {strings.moderation.admin.userMessageLabel}
                  </Text>
                  <Text
                    style={{
                      color: userMessage.length > 500 ? colors.danger : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    }}
                  >
                    {userMessage.length}/500
                  </Text>
                </View>
                <TextInput
                  value={userMessage}
                  onChangeText={txt => {
                    setUserMessage(txt);
                    setHasManuallyEditedMessage(true);
                  }}
                  placeholder={strings.moderation.admin.userMessagePlaceholder}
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
            )}

            {/* Admin Note (optional for content actions) */}
            {!isUserAction && (
              <View style={{ marginBottom: spacing.md }}>
                <View style={styles.labelRow}>
                  <Text
                    style={[
                      styles.label,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    Admin Note (Optional)
                  </Text>
                  <Text
                    style={{
                      color: adminNote.length > 500 ? colors.danger : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    }}
                  >
                    {adminNote.length}/500
                  </Text>
                </View>
                <TextInput
                  value={adminNote}
                  onChangeText={setAdminNote}
                  placeholder={strings.moderation.admin.adminNotePlaceholder}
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
            )}

            {/* Notice Disclaimer text */}
            <View style={styles.disclaimerRow}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
              <Text
                style={{
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginLeft: 4,
                  flex: 1,
                }}
              >
                {strings.moderation.admin.actionNoticeDisclaimer}
              </Text>
            </View>

            {/* Confirm Button */}
            <View style={{ marginTop: spacing.md }}>
              <Button
                title={getConfirmLabel()}
                onPress={handleSubmit}
                loading={isSubmitting}
                disabled={
                  isSubmitting ||
                  (isUserAction && userMessage.trim().length === 0) ||
                  userMessage.length > 500 ||
                  adminNote.length > 500
                }
                variant="primary"
                style={
                  mode === 'ban' || mode === 'delete_review' || mode === 'remove'
                    ? { backgroundColor: colors.danger }
                    : undefined
                }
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
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  label: {},
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  daysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dayChip: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textArea: {
    borderWidth: 1,
    height: 80,
    textAlignVertical: 'top',
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
});
