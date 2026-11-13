/**
 * Deduplication utilities for list items and chat messages.
 */

/**
 * Deduplicates an array of items by a unique string ID, preserving the first occurrence.
 * In __DEV__, warns when a duplicate ID is encountered and dropped.
 */
export function dedupeById<T>(
  items: T[],
  getId: (item: T) => string,
  location = 'general'
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const id = getId(item);
    if (seen.has(id)) {
      if (__DEV__) {
        console.warn(`[dedupe] Dropped duplicate id "${id}" at ${location}`);
      }
      continue;
    }
    seen.add(id);
    result.push(item);
  }

  return result;
}

export interface DedupeMessageItem {
  message_id: string;
  created_at: string;
  sendingStatus?: string;
  tempId?: string;
}

/**
 * Deduplicates chat messages by message_id:
 * - Keeps the first occurrence.
 * - Prefers a real server message over an optimistic message if both exist.
 * - Sorts by created_at descending with message_id as a stable tiebreaker.
 * - In __DEV__, warns when a duplicate is dropped.
 */
export function dedupeMessages<T extends DedupeMessageItem>(
  items: T[],
  location = 'messages'
): T[] {
  const map = new Map<string, T>();

  const isOptimistic = (item: T): boolean =>
    Boolean(item.tempId) ||
    item.message_id.startsWith('temp-') ||
    item.sendingStatus === 'sending' ||
    item.sendingStatus === 'failed';

  for (const item of items) {
    const id = String(item.message_id);
    const existing = map.get(id);

    if (!existing) {
      map.set(id, item);
      continue;
    }

    const existingIsOptimistic = isOptimistic(existing);
    const itemIsOptimistic = isOptimistic(item);

    if (existingIsOptimistic && !itemIsOptimistic) {
      // Prefer real message over optimistic one
      if (__DEV__) {
        console.warn(
          `[dedupe] Dropped duplicate optimistic message id "${id}" at ${location} in favor of real message`
        );
      }
      map.set(id, item);
    } else {
      // Keep existing first occurrence
      if (__DEV__) {
        console.warn(
          `[dedupe] Dropped duplicate message id "${id}" at ${location}`
        );
      }
    }
  }

  const result = Array.from(map.values());

  result.sort((a, b) => {
    const timeA = new Date(a.created_at).getTime();
    const timeB = new Date(b.created_at).getTime();
    const safeA = Number.isNaN(timeA) ? 0 : timeA;
    const safeB = Number.isNaN(timeB) ? 0 : timeB;
    if (safeB !== safeA) {
      return safeB - safeA;
    }
    return String(b.message_id).localeCompare(String(a.message_id));
  });

  return result;
}

