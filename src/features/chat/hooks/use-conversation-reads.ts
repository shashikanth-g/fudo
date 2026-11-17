import { useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getConversationReads } from '../api';
import { ConversationReadItem } from '../types';

/**
 * Hook to fetch and periodically poll read receipts for other members of a conversation.
 * Refetches every 15 seconds while conversation screen is focused and app is active.
 * Refetches immediately on focus and on app resume.
 */
export function useConversationReads(
  conversationId: string | null | undefined,
  isScreenFocused = true
) {
  const { user } = useSession();
  const userId = user?.id;

  const [isAppActive, setIsAppActive] = useState<boolean>(
    AppState.currentState === 'active'
  );

  const shouldPoll = Boolean(isScreenFocused && isAppActive && userId && conversationId);

  const query = useQuery<ConversationReadItem[], Error>({
    queryKey: ['chat', 'reads', userId, conversationId],
    queryFn: async () => {
      if (!conversationId) return [];
      return getConversationReads(conversationId);
    },
    enabled: Boolean(userId && conversationId),
    refetchInterval: shouldPoll ? 15_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 1000 * 5,
  });

  // AppState listener for app resume & polling status
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        const active = nextState === 'active';
        setIsAppActive(active);
        if (active && isScreenFocused && conversationId) {
          void query.refetch();
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, [conversationId, isScreenFocused, query]);

  return query;
}
