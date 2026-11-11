import { parseIncomingLink, setPendingDeepLink } from '@/features/share';

/**
 * Expo Router Native Intent Redirection
 * Intercepts native incoming links (app scheme, web URLs, or Expo Go links)
 * and maps them to internal application routes:
 * - /p/{id}     -> /post/{id}
 * - /place/{id} -> /place/{id}
 * - /u/{id}     -> /user/{id}
 *
 * If the link or UUID is invalid, returns '/' (never throws).
 * Also stores the target in memory in case the user is currently logged out.
 */
export function redirectSystemPath({
  path,
  initial: _initial,
}: {
  path: string;
  initial: boolean;
}): string {
  try {
    const parsed = parseIncomingLink(path);
    if (!parsed) {
      return '/';
    }

    let target = '/';
    if (parsed.type === 'post') {
      target = `/post/${parsed.id}`;
    } else if (parsed.type === 'place') {
      target = `/place/${parsed.id}`;
    } else if (parsed.type === 'user') {
      target = `/user/${parsed.id}`;
    }

    // Save in memory for deferred navigation after login/onboarding if needed
    setPendingDeepLink(target);

    return target;
  } catch {
    return '/';
  }
}

