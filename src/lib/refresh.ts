import { useCallback } from 'react';

/**
 * Creates a refresh handler for React Native RefreshControl that awaits
 * a query refetch function, ignores the result, swallows errors,
 * and returns Promise<void>.
 */
export function useRefreshHandler(
  refetch: () => Promise<unknown>
): () => Promise<void> {
  return useCallback(async () => {
    try {
      await refetch();
    } catch {
      // Swallowed: React Query captures errors in query state
    }
  }, [refetch]);
}

/**
 * Standalone helper that wraps a refetch function into a safe async handler
 * returning Promise<void> without throwing.
 */
export function createRefreshHandler(
  refetch: () => Promise<unknown>
): () => Promise<void> {
  return async () => {
    try {
      await refetch();
    } catch {
      // Swallowed: React Query captures errors in query state
    }
  };
}
