/**
 * In-memory store for deep link targets received while the user is logged out.
 * Strictly stored in-memory only (never persisted to disk/AsyncStorage).
 */
let pendingDeepLinkTarget: string | null = null;

export function setPendingDeepLink(target: string | null): void {
  pendingDeepLinkTarget = target;
}

export function getPendingDeepLink(): string | null {
  return pendingDeepLinkTarget;
}

export function consumePendingDeepLink(): string | null {
  const target = pendingDeepLinkTarget;
  pendingDeepLinkTarget = null;
  return target;
}

export function clearPendingDeepLink(): void {
  pendingDeepLinkTarget = null;
}

