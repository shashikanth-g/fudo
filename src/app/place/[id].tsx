import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '@/components';
import { strings } from '@/config';
import { getPlaceById } from '@/features/map/api';
import { useTheme } from '@/theme';
import { Place } from '@/types/database';

export default function PlaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing, typography, radius } = useTheme();

  const [place, setPlace] = useState<Place | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadPlace() {
      if (!id) {
        setLoading(false);
        setError(strings.place.notFound);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const data = await getPlaceById(id);
        if (!isMounted) return;

        if (!data) {
          setError(strings.place.notFound);
        } else {
          setPlace(data);
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        const msg = err instanceof Error ? err.message : strings.place.notFound;
        setError(msg);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadPlace();

    return () => {
      isMounted = false;
    };
  }, [id]);

  return (
    <ScreenContainer>
      {/* Back Button Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={strings.place.backButton}
          style={[
            styles.backButton,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.full,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text
            style={[
              styles.loadingText,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                marginTop: spacing.md,
              },
            ]}
          >
            {strings.place.loading}
          </Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.errorText,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.lg,
              },
            ]}
          >
            {error}
          </Text>
        </View>
      ) : (
        <View style={styles.contentContainer}>
          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xxl,
                lineHeight: typography.lineHeights.xxl,
                marginBottom: spacing.sm,
              },
            ]}
          >
            {place?.name}
          </Text>

          <View
            style={[
              styles.comingSoonBadge,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
                marginTop: spacing.lg,
              },
            ]}
          >
            <Ionicons
              name="restaurant-outline"
              size={24}
              color={colors.primary}
              style={{ marginBottom: spacing.xs }}
            />
            <Text
              style={[
                styles.comingSoonText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.place.comingSoon}
            </Text>
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  loadingText: {},
  errorText: {
    textAlign: 'center',
  },
  contentContainer: {
    paddingTop: 16,
  },
  title: {},
  comingSoonBadge: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonText: {
    textAlign: 'center',
  },
});
