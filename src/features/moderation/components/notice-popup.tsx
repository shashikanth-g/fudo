import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  AppState,
  AppStateStatus,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Href, useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { useTheme } from '@/theme';
import { useUnreadNoticeCount } from '../hooks';

// Session-level memory set of shown unread counts to prevent duplicate pop-ups in the same session
const shownCountsInSession = new Set<number>();

export const NoticePopup = memo(function NoticePopup() {
  const router = useRouter();
  const segments = useSegments();
  const { session, onboarded } = useSession();
  const { colors, radius, spacing, typography } = useTheme();

  const { data: unreadCount, refetch } = useUnreadNoticeCount();
  const [visible, setVisible] = useState(false);

  // Check whether we are on a screen where popup should never be shown
  const isSuppressedScreen =
    !session ||
    !onboarded ||
    segments[0] === '(auth)' ||
    segments[0] === 'admin';

  const checkAndShowPopup = useCallback(
    (count: number | undefined) => {
      if (isSuppressedScreen) return;
      if (!count || count <= 0) return;

      if (!shownCountsInSession.has(count)) {
        shownCountsInSession.add(count);
        setVisible(true);
      }
    },
    [isSuppressedScreen]
  );

  // On mount and when unreadCount changes
  useEffect(() => {
    checkAndShowPopup(unreadCount);
  }, [unreadCount, checkAndShowPopup]);

  // On app resume / foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && session && onboarded) {
        refetch().then(res => {
          checkAndShowPopup(res.data);
        });
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      sub.remove();
    };
  }, [session, onboarded, refetch, checkAndShowPopup]);

  const handleRead = useCallback(() => {
    setVisible(false);
    router.push('/settings/notices' as Href);
  }, [router]);

  const handleLater = useCallback(() => {
    setVisible(false);
  }, []);

  if (!visible || isSuppressedScreen) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleLater}
    >
      <TouchableWithoutFeedback onPress={handleLater}>
        <View style={[styles.backdrop, { backgroundColor: colors.scrim }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.lg,
                  padding: spacing.lg,
                },
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: colors.primaryMuted,
                    borderRadius: radius.full,
                    marginBottom: spacing.md,
                  },
                ]}
              >
                <Ionicons name="notifications" size={28} color={colors.primary} />
              </View>

              <Text
                style={{
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.lg,
                  lineHeight: typography.lineHeights.lg,
                  textAlign: 'center',
                  marginBottom: spacing.sm,
                }}
              >
                {strings.moderation.notices.popUpTitle}
              </Text>

              <View style={[styles.buttonRow, { marginTop: spacing.md }]}>
                <TouchableOpacity
                  onPress={handleLater}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={strings.moderation.notices.popUpLater}
                  style={[
                    styles.secondaryButton,
                    {
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      paddingVertical: spacing.sm,
                      marginRight: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    }}
                  >
                    {strings.moderation.notices.popUpLater}
                  </Text>
                </TouchableOpacity>

                <View style={{ flex: 1 }}>
                  <Button
                    title={strings.moderation.notices.popUpRead}
                    onPress={handleRead}
                    variant="primary"
                  />
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    borderWidth: 1,
  },
  iconCircle: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
