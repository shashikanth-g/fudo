import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig, strings } from '@/config';
import { useSession } from '@/features/auth';
import { useTheme } from '@/theme';

export function CravesPlaceholder() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { colors, radius, spacing, typography } = useTheme();
  const { craves } = appConfig.tabs;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Top Header with Create button */}
      <View
        style={[
          styles.headerBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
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
          {craves.label}
        </Text>

        {session && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/create-post' as Href)}
            accessibilityRole="button"
            accessibilityLabel={strings.posts.createPost}
            style={[
              styles.createButton,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
              },
            ]}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text
              style={[
                styles.createButtonText,
                {
                  color: '#FFFFFF',
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {strings.posts.create}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.content}>
        <PlaceholderScreen
          title={craves.title}
          description={craves.description}
          iconName="play-circle-outline"
          badgeText={craves.label}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {},
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  createButtonText: {},
  content: {
    flex: 1,
  },
});
