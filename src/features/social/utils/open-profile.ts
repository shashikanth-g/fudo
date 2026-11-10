import { useCallback } from 'react';
import { Href, useRouter } from 'expo-router';
import { useSession } from '@/features/auth';

/**
 * Hook providing a callback to open a user's profile.
 * Automatically handles the "is it me" check:
 * - If the userId matches the authenticated user, navigates directly to the Profile tab.
 * - Otherwise, navigates to the public profile screen at `/user/[id]`.
 */
export function useOpenProfile() {
  const router = useRouter();
  const { user } = useSession();

  return useCallback(
    (userId: string | null | undefined) => {
      if (!userId) return;
      if (user?.id && userId === user.id) {
        router.push('/(tabs)/profile' as Href);
      } else {
        router.push(`/user/${userId}` as Href);
      }
    },
    [router, user]
  );
}

/**
 * Functional navigation helper when router is already in scope.
 */
export function navigateToProfile(
  router: ReturnType<typeof useRouter>,
  userId: string | null | undefined,
  currentUserId?: string | null
) {
  if (!userId) return;
  if (currentUserId && userId === currentUserId) {
    router.push('/(tabs)/profile' as Href);
  } else {
    router.push(`/user/${userId}` as Href);
  }
}
