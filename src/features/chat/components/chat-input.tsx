import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useMyRestriction } from '@/features/moderation';
import { useTheme } from '@/theme';

interface ChatInputProps {
  onSend: (text: string) => Promise<void> | void;
  isSending?: boolean;
  disabled?: boolean;
  disabledMessage?: string;
  placeholder?: string;
  onPressVote?: () => void;
}

export const ChatInput = memo(function ChatInput({
  onSend,
  isSending = false,
  disabled = false,
  disabledMessage,
  placeholder = strings.chat.inputPlaceholder,
  onPressVote,
}: ChatInputProps) {
  const { colors, typography, spacing, radius } = useTheme();
  const [text, setText] = useState('');
  const { isRestricted, checkRestrictedAction } = useMyRestriction();

  const trimmed = text.trim();
  const canSend = !disabled && !isSending && trimmed.length > 0 && trimmed.length <= 2000;
  const showCounter = text.length > 1800;

  const handleSend = useCallback(async () => {
    if (checkRestrictedAction()) return;
    if (!canSend) return;
    const toSend = trimmed;
    try {
      await onSend(toSend);
      setText('');
    } catch {
      // Keep text intact so user does not lose message
    }
  }, [checkRestrictedAction, canSend, trimmed, onSend]);

  const handlePressVote = useCallback(() => {
    if (checkRestrictedAction()) return;
    onPressVote?.();
  }, [checkRestrictedAction, onPressVote]);

  if (disabled && disabledMessage) {
    return (
      <View
        style={[
          styles.disabledContainer,
          {
            backgroundColor: colors.surfaceSubtle,
            borderTopColor: colors.border,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <Text
          style={[
            styles.disabledText,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {disabledMessage}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      {showCounter && (
        <View style={styles.counterRow}>
          <Text
            style={[
              styles.counterText,
              {
                color: text.length > 2000 ? colors.danger : colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {strings.chat.charCount.replace('{count}', String(text.length))}
          </Text>
        </View>
      )}

      <View style={styles.inputRow}>
        {onPressVote && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handlePressVote}
            disabled={disabled || isSending}
            accessibilityRole="button"
            accessibilityLabel={strings.chat.startVoteButton}
            style={[
              styles.actionButton,
              {
                borderRadius: radius.full,
                marginRight: spacing.xs,
                opacity: isRestricted ? 0.4 : 1,
              },
            ]}
          >
            <Ionicons
              name="podium-outline"
              size={22}
              color={disabled || isRestricted ? colors.textMuted : colors.primary}
            />
          </TouchableOpacity>
        )}

        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          editable={!disabled && !isSending}
          multiline
          maxLength={2100}
          style={[
            styles.input,
            {
              backgroundColor: colors.surfaceSubtle,
              color: colors.text,
              borderRadius: radius.lg,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.base,
              paddingHorizontal: spacing.md,
              paddingVertical: Platform.select({ ios: spacing.sm, default: 6 }),
              maxHeight: 110,
            },
          ]}
        />

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleSend}
          disabled={!canSend && !isRestricted}
          accessibilityRole="button"
          accessibilityLabel={strings.chat.send}
          accessibilityState={{ disabled: !canSend && !isRestricted }}
          style={[
            styles.sendButton,
            {
              backgroundColor: canSend && !isRestricted ? colors.primary : colors.surfaceSubtle,
              borderRadius: radius.full,
              marginLeft: spacing.sm,
              opacity: isRestricted ? 0.4 : 1,
            },
          ]}
        >
          {isSending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name="arrow-up"
              size={20}
              color={canSend ? '#FFFFFF' : colors.textMuted}
            />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  counterRow: {
    alignItems: 'flex-end',
    marginBottom: 4,
  },
  counterText: {},
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  actionButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 38,
  },
  sendButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledContainer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledText: {
    textAlign: 'center',
  },
});

