import React, { useEffect } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Href, Stack, useRouter } from 'expo-router';
import { strings } from '@/config';
import { useIsAdmin } from '@/features/admin';
import { useTheme } from '@/theme';

export default function AdminLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAdmin, isLoading } = useIsAdmin();
  const { colors } = useTheme();

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      Alert.alert(
        strings.admin.notAuthorizedTitle,
        strings.admin.notAuthorized,
        [
          {
            text: strings.common.ok,
            onPress: () => router.replace('/(tabs)/profile' as Href),
          },
        ]
      );
    }
  }, [isLoading, isAdmin, router]);

  if (isLoading) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background, paddingTop: insets.top },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="pending-places" options={{ headerShown: false }} />
      <Stack.Screen name="place-review/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="claims" options={{ headerShown: false }} />
      <Stack.Screen name="places" options={{ headerShown: false }} />
      <Stack.Screen name="owners" options={{ headerShown: false }} />
      <Stack.Screen name="suggestions" options={{ headerShown: false }} />
      <Stack.Screen name="activity" options={{ headerShown: false }} />
      <Stack.Screen name="reports" options={{ headerShown: false }} />
      <Stack.Screen name="report/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
