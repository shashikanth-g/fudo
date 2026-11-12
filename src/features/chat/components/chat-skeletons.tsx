import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export const ConversationListSkeleton = memo(function ConversationListSkeleton() {
  const { colors, spacing, radius } = useTheme();

  return (
    <View style={styles.container}>
      {[0, 1, 2, 3, 4, 5].map(idx => (
        <View
          key={idx}
          style={[
            styles.item,
            {
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.md,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.full,
                marginRight: spacing.md,
              },
            ]}
          />
          <View style={styles.textColumn}>
            <View
              style={[
                styles.title,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            />
            <View
              style={[
                styles.preview,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.sm,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
});

export const MessageListSkeleton = memo(function MessageListSkeleton() {
  const { colors, spacing, radius } = useTheme();

  return (
    <View style={styles.container}>
      {[0, 1, 2, 3, 4].map(idx => {
        const isRight = idx % 2 === 0;
        return (
          <View
            key={idx}
            style={[
              styles.messageRow,
              {
                alignItems: isRight ? 'flex-end' : 'flex-start',
                paddingHorizontal: spacing.md,
                marginVertical: spacing.xs,
              },
            ]}
          >
            <View
              style={[
                styles.messageBubble,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.lg,
                  width: idx % 3 === 0 ? 180 : 120,
                  height: 38,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 50,
    height: 50,
  },
  textColumn: {
    flex: 1,
  },
  title: {
    width: 140,
    height: 16,
  },
  preview: {
    width: 220,
    height: 12,
  },
  messageRow: {
    width: '100%',
  },
  messageBubble: {},
});

