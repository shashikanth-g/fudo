import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Keyboard,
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
import { REPORT_REASONS_BY_TYPE, strings } from '@/config';
import { useSession } from '@/features/auth';
import { useBlockUser } from '@/features/chat/hooks/use-block-user';
import { useTheme } from '@/theme';
import { useReportContent } from '../hooks/use-report-content';
import { ReportReason, ReportTargetType } from '../types';
import { ReportReasonRow } from './report-reason-row';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = Math.min(SCREEN_HEIGHT * 0.85, 680);

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string | null;
  authorUsername?: string | null;
  initialReason?: ReportReason;
}

export interface ReportSheetProps {
  visible: boolean;
  target: ReportTarget | null;
  onClose: () => void;
}

export const ReportSheet = memo(function ReportSheet({
  visible,
  target,
  onClose,
}: ReportSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();
  const { user } = useSession();
  const currentUserId = user?.id;

  const slideAnim = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const [selectedReason, setSelectedReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [step, setStep] = useState<'form' | 'success'>('form');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);

  const reportMutation = useReportContent();
  const blockMutation = useBlockUser();

  const allowedReasons = useMemo(() => {
    if (!target) return [];
    return REPORT_REASONS_BY_TYPE[target.targetType] || [];
  }, [target]);

  // Reset or initialize state when target/visible changes
  useEffect(() => {
    if (visible && target) {
      setSelectedReason(target.initialReason ?? null);
      setDetails('');
      setStep('form');
      setErrorMessage(null);
      setIsBlocked(false);

      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: SHEET_HEIGHT,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [visible, target, slideAnim]);

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    Animated.timing(slideAnim, {
      toValue: SHEET_HEIGHT,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  }, [slideAnim, onClose]);

  const handleSubmit = useCallback(async () => {
    if (!target || !selectedReason) return;
    setErrorMessage(null);
    Keyboard.dismiss();

    try {
      await reportMutation.mutateAsync({
        targetType: target.targetType,
        targetId: target.targetId,
        reason: selectedReason,
        details: details.trim() || null,
      });
      setStep('success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : strings.reports.errors.generic;
      setErrorMessage(msg);
    }
  }, [target, selectedReason, details, reportMutation]);

  const handleBlockUser = useCallback(() => {
    if (!target?.authorId) return;
    const username = target.authorUsername || 'user';

    Alert.alert(
      strings.reports.blockUserConfirmTitle.replace('{username}', username),
      strings.reports.blockUserConfirmMessage,
      [
        { text: strings.common?.cancel ?? 'Cancel', style: 'cancel' },
        {
          text: strings.reports.blockUserConfirm,
          style: 'destructive',
          onPress: async () => {
            try {
              await blockMutation.mutateAsync({
                targetUserId: target.authorId!,
                block: true,
              });
              setIsBlocked(true);
            } catch (err) {
              Alert.alert(
                strings.common?.error ?? 'Error',
                err instanceof Error ? err.message : strings.reports.errors.generic
              );
            }
          },
        },
      ]
    );
  }, [target, blockMutation]);

  if (!visible && !target) return null;

  const canShowBlock =
    step === 'success' &&
    Boolean(target?.authorId) &&
    target?.authorId !== currentUserId;

  return (
    <Modal
      animationType="none"
      onRequestClose={handleClose}
      transparent
      visible={visible}
    >
      <View style={styles.backdrop}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
          style={styles.keyboardAvoid}
        >
          <Animated.View
            style={[
              styles.sheetContainer,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                maxHeight: SHEET_HEIGHT,
                paddingBottom: insets.bottom + spacing.md,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View style={styles.headerLeft}>
                <Text
                  style={{
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                    lineHeight: typography.lineHeights.lg,
                  }}
                >
                  {step === 'form' ? strings.reports.title : strings.reports.successTitle}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityLabel="Close report modal"
                accessibilityRole="button"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={handleClose}
                style={styles.closeButton}
              >
                <Ionicons color={colors.textMuted} name="close" size={24} />
              </TouchableOpacity>
            </View>

            {step === 'form' ? (
              <ScrollView
                bounces={false}
                contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Error Banner */}
                {errorMessage ? (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: '#FFEBEE',
                        borderColor: colors.danger,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                        marginBottom: spacing.md,
                      },
                    ]}
                  >
                    <Ionicons color={colors.danger} name="alert-circle-outline" size={18} />
                    <Text
                      style={{
                        color: colors.danger,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.sm,
                        lineHeight: typography.lineHeights.sm,
                        marginLeft: spacing.xs,
                        flex: 1,
                      }}
                    >
                      {errorMessage}
                    </Text>
                  </View>
                ) : null}

                {/* Reasons List */}
                <View style={{ marginBottom: spacing.md }}>
                  {allowedReasons.map(reason => (
                    <ReportReasonRow
                      key={reason}
                      onSelect={() => {
                        setSelectedReason(reason);
                        setErrorMessage(null);
                      }}
                      reason={reason}
                      selected={selectedReason === reason}
                    />
                  ))}
                </View>

                {/* Optional Details Input */}
                <View style={{ marginBottom: spacing.md }}>
                  <TextInput
                    maxLength={500}
                    multiline
                    numberOfLines={3}
                    onChangeText={text => {
                      setDetails(text);
                      setErrorMessage(null);
                    }}
                    placeholder={strings.reports.tellUsMorePlaceholder}
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        color: colors.text,
                        padding: spacing.sm,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                        lineHeight: typography.lineHeights.sm,
                      },
                    ]}
                    value={details}
                  />
                  {details.length >= 400 && (
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        lineHeight: typography.lineHeights.xs,
                        textAlign: 'right',
                        marginTop: 4,
                      }}
                    >
                      {details.length}/500
                    </Text>
                  )}
                </View>

                {/* Privacy Notices */}
                <View style={{ marginBottom: spacing.lg }}>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      lineHeight: typography.lineHeights.xs,
                      marginBottom: 4,
                    }}
                  >
                    {strings.reports.anonymousNotice}
                  </Text>
                  {target?.targetType === 'message' && (
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        lineHeight: typography.lineHeights.xs,
                      }}
                    >
                      {strings.reports.messagePrivacyNotice}
                    </Text>
                  )}
                </View>

                {/* Submit Button */}
                <Button
                  disabled={!selectedReason || reportMutation.isPending}
                  loading={reportMutation.isPending}
                  onPress={handleSubmit}
                  title={
                    reportMutation.isPending
                      ? strings.reports.submitting
                      : strings.reports.sendReport
                  }
                  variant="primary"
                />
              </ScrollView>
            ) : (
              /* Success Step */
              <View style={[styles.successContainer, { padding: spacing.xl }]}>
                <View
                  style={[
                    styles.successIconWrapper,
                    {
                      backgroundColor: '#E8F5E9',
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <Ionicons
                    color={colors.success}
                    name="checkmark-circle"
                    size={56}
                  />
                </View>

                <Text
                  style={{
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                    lineHeight: typography.lineHeights.lg,
                    textAlign: 'center',
                    marginTop: spacing.md,
                  }}
                >
                  {strings.reports.successTitle}
                </Text>

                <Text
                  style={{
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.base,
                    lineHeight: typography.lineHeights.base,
                    textAlign: 'center',
                    marginTop: spacing.sm,
                    marginBottom: spacing.xl,
                  }}
                >
                  {strings.reports.successMessage}
                </Text>

                {/* Block User Action */}
                {canShowBlock && (
                  <View style={{ width: '100%', marginBottom: spacing.md }}>
                    <Button
                      disabled={isBlocked || blockMutation.isPending}
                      loading={blockMutation.isPending}
                      onPress={handleBlockUser}
                      title={
                        isBlocked
                          ? strings.reports.blockedBadge
                          : strings.reports.blockUser.replace(
                              '{username}',
                              target?.authorUsername || 'user'
                            )
                      }
                      variant="outline"
                    />
                  </View>
                )}

                {/* Done Button */}
                <View style={{ width: '100%' }}>
                  <Button
                    onPress={handleClose}
                    title={strings.reports.done}
                    variant="primary"
                  />
                </View>
              </View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  keyboardAvoid: {
    justifyContent: 'flex-end',
    width: '100%',
  },
  sheetContainer: {
    width: '100%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  scrollContent: {
    flexGrow: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  textInput: {
    borderWidth: 1,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  successContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconWrapper: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
