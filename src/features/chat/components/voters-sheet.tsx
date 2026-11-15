import React, { memo, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { PollVoterItem } from '@/types/database';
import { usePollVoters } from '../hooks/use-poll';

interface VotersSheetProps {
  visible: boolean;
  pollId: string | null;
  optionId: string | null;
  optionTitle: string;
  onClose: () => void;
}

const VoterRow = memo(function VoterRow({
  item,
}: {
  item: PollVoterItem;
}) {
  const { colors, typography, spacing } = useTheme();
  const displayName = item.display_name || item.username || 'User';

  return (
    <View
      style={[
        styles.voterRow,
        {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2,
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <Avatar
        url={item.avatar_url}
        name={displayName}
        size={40}
        style={{ marginRight: spacing.md }}
      />
      <View style={styles.voterInfo}>
        <Text
          numberOfLines={1}
          style={[
            styles.voterName,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
            },
          ]}
        >
          {displayName}
        </Text>
        {Boolean(item.username) && (
          <Text
            numberOfLines={1}
            style={[
              styles.voterHandle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            @{item.username}
          </Text>
        )}
      </View>
    </View>
  );
});

export const VotersSheet = memo(function VotersSheet({
  visible,
  pollId,
  optionId,
  optionTitle,
  onClose,
}: VotersSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, radius, spacing, typography } = useTheme();

  const slideAnim = useRef(new Animated.Value(400)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const { data: voters = [], isLoading } = usePollVoters(
    pollId,
    optionId,
    visible
  );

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
          toValue: 400,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, slideAnim]);

  const keyExtractor = useCallback((item: PollVoterItem) => item.user_id, []);

  const renderItem = useCallback(
    ({ item }: { item: PollVoterItem }) => <VoterRow item={item} />,
    []
  );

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

      <View style={styles.sheetWrapper} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: Math.max(insets.bottom, spacing.md),
              transform: [{ translateY: slideAnim }],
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
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <View style={styles.headerTitleCol}>
              <Text
                style={[
                  styles.headerLabel,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.chat.votersTitle}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.headerOptionName,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {optionTitle}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={strings.common.close}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* List or Loading */}
          <View style={styles.listContainer}>
            {isLoading ? (
              <View style={[styles.centered, { padding: spacing.xl }]}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : voters.length === 0 ? (
              <View style={[styles.centered, { padding: spacing.xl }]}>
                <Text
                  style={[
                    styles.emptyText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.chat.noVoters}
                </Text>
              </View>
            ) : (
              <FlatList
                data={voters}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                contentContainerStyle={styles.listContent}
              />
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetContent: {
    maxHeight: '60%',
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleCol: {
    flex: 1,
    marginRight: 8,
  },
  headerLabel: {},
  headerOptionName: {
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  listContainer: {
    minHeight: 180,
    maxHeight: 340,
  },
  listContent: {
    flexGrow: 1,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {},
  voterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voterInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  voterName: {},
  voterHandle: {
    marginTop: 1,
  },
});
