import React, { memo, useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface ShareSheetProps {
  visible: boolean;
  onClose: () => void;
  onShare: () => void;
  onSendInChat?: () => void;
  title?: string;
}

export const ShareSheet = memo(function ShareSheet({
  visible,
  onClose,
  onShare,
  onSendInChat,
  title = strings.share.share,
}: ShareSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();

  const slideAnim = useRef(new Animated.Value(300)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 300,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, slideAnim]);

  const handleSharePress = () => {
    onClose();
    // Small timeout to let modal dismiss cleanly before opening native share sheet
    setTimeout(() => {
      onShare();
    }, 150);
  };

  const handleSendInChatPress = () => {
    onClose();
    setTimeout(() => {
      onSendInChat?.();
    }, 150);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={[
            styles.backdrop,
            {
              backgroundColor: colors.scrim,
              opacity: fadeAnim,
            },
          ]}
        />
      </TouchableWithoutFeedback>

      <View style={styles.sheetContainer} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: Math.max(insets.bottom, spacing.lg),
              paddingHorizontal: spacing.lg,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Handle bar */}
          <View style={styles.handleContainer}>
            <View
              style={[
                styles.handleBar,
                {
                  backgroundColor: colors.border,
                  borderRadius: radius.full,
                },
              ]}
            />
          </View>

          {/* Title */}
          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                marginBottom: spacing.md,
              },
            ]}
          >
            {title}
          </Text>

          {/* Option: Send in chat (if supported for this content) */}
          {Boolean(onSendInChat) && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleSendInChatPress}
              accessibilityRole="button"
              accessibilityLabel={strings.chat.sendInChat}
              style={[
                styles.optionButton,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.md,
                  marginBottom: spacing.sm,
                },
              ]}
            >
              <View
                style={[
                  styles.optionIconContainer,
                  { backgroundColor: colors.primaryMuted, borderRadius: radius.full },
                ]}
              >
                <Ionicons name="paper-plane-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.optionTextWrapper}>
                <Text
                  style={[
                    styles.optionTitle,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.chat.sendInChat}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Option: Share via native sheet */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSharePress}
            accessibilityRole="button"
            accessibilityLabel={strings.share.share}
            style={[
              styles.optionButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                paddingHorizontal: spacing.md,
                marginBottom: spacing.sm,
              },
            ]}
          >
            <View
              style={[
                styles.optionIconContainer,
                { backgroundColor: colors.primaryMuted, borderRadius: radius.full },
              ]}
            >
              <Ionicons name="share-social-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.optionTextWrapper}>
              <Text
                style={[
                  styles.optionTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.share.share}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Cancel Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={strings.common.cancel}
            style={[
              styles.cancelButton,
              {
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                marginTop: spacing.xs,
              },
            ]}
          >
            <Text
              style={[
                styles.cancelText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.common.cancel}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContent: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 36,
    height: 4,
  },
  title: {
    textAlign: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIconContainer: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionTextWrapper: {
    flex: 1,
  },
  optionTitle: {},
  cancelButton: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {},
});
