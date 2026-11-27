import React, { useEffect, useState } from 'react';
import { Href, Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider, useSession } from '@/features/auth';
import { useChatRealtime } from '@/features/chat';
import { NoticePopup } from '@/features/moderation';
import { consumePendingDeepLink } from '@/features/share';
import { setupOnlineManager } from '@/lib/online-manager';
import { ThemeProvider, useTheme } from '@/theme';

// Connect NetInfo to React Query's onlineManager for automatic pause/resume/refetch
setupOnlineManager();

SplashScreen.preventAutoHideAsync();

function RootNavigation({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { session, user, isLoading: isAuthLoading, onboarded } = useSession();
  const segments = useSegments();
  const router = useRouter();
  const { isDark } = useTheme();

  // Global realtime sync for active user
  useChatRealtime(user?.id);

  // Hide splash screen once fonts and auth session restoration are complete
  useEffect(() => {
    if (fontsLoaded && !isAuthLoading) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, isAuthLoading]);

  // Protected route navigation guard
  useEffect(() => {
    if (!fontsLoaded || isAuthLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const currentScreen = segments[1];

    if (!session) {
      // 1. Unauthenticated users can only view screens in the (auth) group
      if (!inAuthGroup) {
        router.replace('/(auth)/welcome');
      }
    } else if (!onboarded) {
      // 2. Authenticated users who haven't completed onboarding are routed to profile-setup
      if (currentScreen !== 'profile-setup') {
        router.replace('/(auth)/profile-setup');
      }
    } else {
      // 3. Authenticated and onboarded users are routed away from (auth) to (tabs) or pending deep link
      if (inAuthGroup) {
        const pendingTarget = consumePendingDeepLink();
        if (pendingTarget) {
          if (user?.id && pendingTarget === `/user/${user.id}`) {
            router.replace('/(tabs)/profile' as Href);
          } else {
            router.replace(pendingTarget as Href);
          }
        } else {
          router.replace('/(tabs)');
        }
      }
    }
  }, [session, user?.id, isAuthLoading, onboarded, segments, fontsLoaded, router]);

  if (!fontsLoaded || isAuthLoading) {
    return null;
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NoticePopup />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="place/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen
          name="place/[id]/review"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="place/[id]/claim"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="create-post/index"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen name="post/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="user/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="user/[id]/followers" options={{ headerShown: false }} />
        <Stack.Screen name="user/[id]/following" options={{ headerShown: false }} />
        <Stack.Screen name="add-place/index" options={{ headerShown: false }} />
        <Stack.Screen name="my-places" options={{ headerShown: false }} />
        <Stack.Screen name="suggest-place" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="owner" options={{ headerShown: false }} />
        <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
        <Stack.Screen name="settings/index" options={{ headerShown: false }} />
        <Stack.Screen name="settings/notices" options={{ headerShown: false }} />
        <Stack.Screen name="settings/delete-account" options={{ headerShown: false }} />
        <Stack.Screen name="settings/blocked" options={{ headerShown: false }} />
        <Stack.Screen name="conversation/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="conversation/new" options={{ headerShown: false }} />
        <Stack.Screen name="group/new" options={{ headerShown: false }} />
        <Stack.Screen name="group/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen
          name="story/create"
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <Stack.Screen
          name="story/[userId]"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
            animation: 'fade',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RootNavigation fontsLoaded={Boolean(fontsLoaded || fontError)} />
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
