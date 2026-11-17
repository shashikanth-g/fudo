import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getStoryFeed } from '../api';
import { StoryFeedItem } from '../types';

export const STORY_FEED_QUERY_KEY = (userId?: string) => ['stories', 'feed', userId ?? 'anonymous'];

/**
 * Fetches the story feed (authors with active unexpired stories).
 * Refetches every 60s while the Chat tab is focused and the app is active,
 * on focus and on app resume. Keeps previous data to prevent layout shift.
 */
export function useStoryFeed(isFocused: boolean = true) {
  const { user } = useSession();
  const userId = user?.id;

  const [appState, setAppState] = useState<AppStateStatus>(
    (AppState.currentState ?? 'active') as AppStateStatus
  );
  const appActive = appState === 'active';

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      setAppState(nextState);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const shouldPoll = Boolean(userId) && isFocused && appActive;

  const query = useQuery<StoryFeedItem[]>({
    queryKey: STORY_FEED_QUERY_KEY(userId),
    queryFn: () => getStoryFeed(50, 0),
    enabled: Boolean(userId),
    refetchInterval: shouldPoll ? 60000 : false,
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
    staleTime: 20000,
  });

  const prevFocusedRef = useRef(isFocused);
  useEffect(() => {
    if (!prevFocusedRef.current && isFocused && userId) {
      void query.refetch();
    }
    prevFocusedRef.current = isFocused;
  }, [isFocused, userId, query]);

  const prevActiveRef = useRef(appActive);
  useEffect(() => {
    if (!prevActiveRef.current && appActive && isFocused && userId) {
      void query.refetch();
    }
    prevActiveRef.current = appActive;
  }, [appActive, isFocused, userId, query]);

  return query;
}
