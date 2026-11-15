import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { useOnlineStatus } from '@/features/map/hooks';
import {
  CreatePollPayload,
  PollData,
  closePoll,
  createPoll,
  getPoll,
  getPollVoters,
  votePoll,
} from '../api';

/**
 * Poll details hook with 8-second polling while open, screen focused, and app active.
 */
export function usePoll(
  pollId: string | null | undefined,
  isScreenFocused = true
) {
  const { user } = useSession();
  const userId = user?.id;
  const isOnline = useOnlineStatus();
  const [isAppActive, setIsAppActive] = useState<boolean>(
    AppState.currentState === 'active'
  );

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        setIsAppActive(nextState === 'active');
      }
    );
    return () => {
      subscription.remove();
    };
  }, []);

  return useQuery<PollData | null, Error>({
    queryKey: ['poll', userId, pollId],
    queryFn: async () => {
      if (!pollId) return null;
      return getPoll(pollId);
    },
    enabled: Boolean(userId && pollId),
    placeholderData: keepPreviousData,
    refetchInterval: query => {
      const poll = query.state.data;
      if (
        poll &&
        poll.status === 'open' &&
        isScreenFocused &&
        isAppActive &&
        isOnline
      ) {
        return 8000;
      }
      return false;
    },
    refetchOnWindowFocus: true,
  });
}

/**
 * Optimistic voting hook. Prevents overlapping requests for the same poll.
 */
export function useVotePoll(pollId: string | null | undefined) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;
  const isVotingRef = useRef(false);

  const mutation = useMutation<
    void,
    Error,
    { optionId: string | null },
    { previousPoll?: PollData | null }
  >({
    mutationFn: async ({ optionId }) => {
      if (!pollId) throw new Error('Missing poll ID');
      return votePoll(pollId, optionId);
    },
    onMutate: async ({ optionId }) => {
      if (!userId || !pollId) return {};

      // Cancel ongoing refetches so optimistic update isn't overwritten
      await queryClient.cancelQueries({ queryKey: ['poll', userId, pollId] });
      const previousPoll = queryClient.getQueryData<PollData | null>([
        'poll',
        userId,
        pollId,
      ]);

      if (previousPoll) {
        const prevOptionId = previousPoll.myOptionId;
        const newOptionId = optionId;

        if (prevOptionId !== newOptionId) {
          let newTotalVotes = previousPoll.totalVotes;
          if (!prevOptionId && newOptionId) {
            newTotalVotes += 1;
          } else if (prevOptionId && !newOptionId) {
            newTotalVotes = Math.max(0, newTotalVotes - 1);
          }

          const updatedOptions = previousPoll.options.map(opt => {
            let votes = opt.votes;
            if (opt.optionId === prevOptionId) {
              votes = Math.max(0, votes - 1);
            }
            if (opt.optionId === newOptionId) {
              votes += 1;
            }
            return {
              ...opt,
              votes,
            };
          });

          queryClient.setQueryData<PollData>(['poll', userId, pollId], {
            ...previousPoll,
            myOptionId: newOptionId,
            totalVotes: newTotalVotes,
            options: updatedOptions,
          });
        }
      }

      return { previousPoll };
    },
    onError: (_err, _vars, context) => {
      if (userId && pollId && context?.previousPoll !== undefined) {
        queryClient.setQueryData(
          ['poll', userId, pollId],
          context.previousPoll
        );
      }
    },
    onSettled: () => {
      isVotingRef.current = false;
      if (userId && pollId) {
        void queryClient.invalidateQueries({
          queryKey: ['poll', userId, pollId],
        });
      }
    },
  });

  const vote = async (optionId: string | null) => {
    if (isVotingRef.current || mutation.isPending) return;
    isVotingRef.current = true;
    try {
      await mutation.mutateAsync({ optionId });
    } catch {
      // Handled in mutation onError
    }
  };

  return {
    vote,
    isVoting: mutation.isPending,
    error: mutation.error,
  };
}

/**
 * Closes an open poll early.
 */
export function useClosePoll(pollId: string | null | undefined) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      if (!pollId) throw new Error('Missing poll ID');
      return closePoll(pollId);
    },
    onSuccess: () => {
      if (userId && pollId) {
        void queryClient.invalidateQueries({
          queryKey: ['poll', userId, pollId],
        });
      }
    },
  });
}

/**
 * Creates a new poll in a group conversation.
 */
export function useCreatePoll(conversationId: string | null | undefined) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<string, Error, Omit<CreatePollPayload, 'conversationId'>>({
    mutationFn: async payload => {
      if (!conversationId) throw new Error('Missing conversation ID');
      return createPoll({
        ...payload,
        conversationId,
      });
    },
    onSuccess: () => {
      if (!userId || !conversationId) return;

      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
    },
  });
}

/**
 * Voters for a specific option in a poll.
 */
export function usePollVoters(
  pollId: string | null | undefined,
  optionId: string | null | undefined,
  enabled = true
) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery({
    queryKey: ['poll', 'voters', userId, pollId, optionId],
    queryFn: async () => {
      if (!pollId || !optionId) return [];
      return getPollVoters(pollId, optionId, 50);
    },
    enabled: Boolean(userId && pollId && optionId && enabled),
    staleTime: 1000 * 15,
  });
}
