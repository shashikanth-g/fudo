import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getActiveConversationId } from './active-conversation';

/**
 * Global Realtime subscription hook for chat.
 * Mounted once while signed in.
 */
export function useChatRealtime(userId: string | null | undefined): void {
  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);
  const fallbackIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isFallbackActiveRef = useRef<boolean>(false);

  useEffect(() => {
    if (!userId) {
      if (channelRef.current) {
        if (__DEV__) {
          console.log('[ChatRealtime] Removing channel on sign out');
        }
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (fallbackIntervalRef.current) {
        clearInterval(fallbackIntervalRef.current);
        fallbackIntervalRef.current = null;
      }
      return;
    }

    const channelName = `chat-realtime-${userId}`;

    const handleRefreshAll = (conversationId?: string | null) => {
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'request-count', userId],
      });

      const openConvId = conversationId ?? getActiveConversationId();
      if (openConvId) {
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'messages', userId, openConvId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'reads', userId, openConvId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'membership', userId, openConvId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'group-members', userId, openConvId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'conversation-info', userId, openConvId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'conversation-details', userId, openConvId],
        });
      }
    };

    const startFallbackPolling = () => {
      if (fallbackIntervalRef.current) return;
      isFallbackActiveRef.current = true;
      if (__DEV__) {
        console.log('[ChatRealtime] Fallback polling enabled (20s)');
      }
      fallbackIntervalRef.current = setInterval(() => {
        const openId = getActiveConversationId();
        if (openId) {
          handleRefreshAll(openId);
        }
      }, 20000);
    };

    const stopFallbackPolling = () => {
      if (fallbackIntervalRef.current) {
        clearInterval(fallbackIntervalRef.current);
        fallbackIntervalRef.current = null;
      }
      isFallbackActiveRef.current = false;
    };

    if (__DEV__) {
      console.log('[ChatRealtime] Creating channel:', channelName);
    }

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        payload => {
          const newMsg = payload.new as { conversation_id?: string };
          handleRefreshAll(newMsg.conversation_id ?? null);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        payload => {
          const updatedMsg = (payload.new || payload.old) as { conversation_id?: string };
          handleRefreshAll(updatedMsg?.conversation_id ?? null);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversation_members',
        },
        payload => {
          const memberRecord = (payload.new || payload.old) as {
            conversation_id?: string;
          };
          handleRefreshAll(memberRecord?.conversation_id ?? null);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
        },
        payload => {
          const convRecord = (payload.new || payload.old) as {
            id?: string;
          };
          handleRefreshAll(convRecord?.id ?? null);
        }
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          if (__DEV__) {
            console.log('[ChatRealtime] Subscribed successfully to', channelName);
          }
          stopFallbackPolling();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (__DEV__) {
            console.warn('[ChatRealtime] Channel error or timeout:', status);
          }
          startFallbackPolling();
        } else if (status === 'CLOSED') {
          if (__DEV__) {
            console.log('[ChatRealtime] Channel closed:', channelName);
          }
        }
      });

    channelRef.current = channel;

    // AppState change listener: re-fetch visible chat data when resuming
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          handleRefreshAll();
        }
      }
    );

    return () => {
      subscription.remove();
      stopFallbackPolling();
      if (channelRef.current) {
        if (__DEV__) {
          console.log('[ChatRealtime] Cleaning up channel:', channelName);
        }
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, queryClient]);
}

