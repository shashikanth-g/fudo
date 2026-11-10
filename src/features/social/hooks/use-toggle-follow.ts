import { useRef } from 'react';
import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { strings } from '@/config';
import { useSession } from '@/features/auth';
import { Profile } from '@/types/database';
import { setFollow } from '../api';
import { FollowListItem, PublicProfileResult } from '../types';

export interface ToggleFollowVariables {
  userId: string;
  follow: boolean;
}

interface ToggleFollowContext {
  targetUserId: string;
  previousPublicProfile?: PublicProfileResult | null;
  previousMyProfile?: Profile;
  previousFollowLists?: [readonly unknown[], unknown][];
}

export function useToggleFollow() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const currentUserId = user?.id;
  const inFlightUsersRef = useRef<Set<string>>(new Set());

  return useMutation<number, Error, ToggleFollowVariables, ToggleFollowContext>({
    mutationFn: async ({ userId, follow }) => {
      if (!currentUserId) {
        throw new Error(strings.social.errors.notSignedIn);
      }
      if (userId === currentUserId) {
        throw new Error(strings.social.errors.cannotFollowSelf);
      }
      return await setFollow(userId, follow);
    },
    onMutate: async ({ userId, follow }) => {
      // 1. Guard against duplicate concurrent taps for the same user
      if (inFlightUsersRef.current.has(userId)) {
        throw new Error('Follow action already in progress');
      }
      inFlightUsersRef.current.add(userId);

      // 2. Cancel related outgoing queries
      await queryClient.cancelQueries({
        queryKey: ['publicProfile', currentUserId, userId],
      });
      await queryClient.cancelQueries({
        queryKey: ['profile', currentUserId],
      });
      await queryClient.cancelQueries({
        queryKey: ['followList'],
      });

      // 3. Snapshot previous values for rollback
      const previousPublicProfile = queryClient.getQueryData<PublicProfileResult | null>([
        'publicProfile',
        currentUserId,
        userId,
      ]);
      const previousMyProfile = queryClient.getQueryData<Profile>([
        'profile',
        currentUserId,
      ]);
      const previousFollowLists = queryClient.getQueriesData({
        queryKey: ['followList'],
      });

      // 4. Optimistically update target public profile
      queryClient.setQueryData<PublicProfileResult | null>(
        ['publicProfile', currentUserId, userId],
        old => {
          if (!old) return old;
          const diff = follow
            ? old.is_following
              ? 0
              : 1
            : old.is_following
              ? -1
              : 0;
          return {
            ...old,
            is_following: follow,
            followers_count: Math.max(0, old.followers_count + diff),
          };
        }
      );

      // 5. Optimistically update my own following count
      queryClient.setQueryData<Profile>(['profile', currentUserId], old => {
        if (!old) return old;
        const diff = follow ? 1 : -1;
        return {
          ...old,
          following_count: Math.max(0, old.following_count + diff),
        };
      });

      // 6. Optimistically update every cached follow list item matching userId
      queryClient.setQueriesData<{
        pages: FollowListItem[][];
        pageParams: unknown[];
      }>({ queryKey: ['followList'] }, old => {
        if (!old || !old.pages) return old;
        return {
          ...old,
          pages: old.pages.map(page =>
            page.map(item =>
              item.user_id === userId
                ? { ...item, is_following: follow }
                : item
            )
          ),
        };
      });

      return {
        targetUserId: userId,
        previousPublicProfile,
        previousMyProfile,
        previousFollowLists,
      };
    },
    onError: (err, { userId }, context) => {
      // Ignore internal deduplication abort
      if (err.message === 'Follow action already in progress') {
        return;
      }

      // Roll back target public profile
      if (context?.previousPublicProfile !== undefined) {
        queryClient.setQueryData(
          ['publicProfile', currentUserId, userId],
          context.previousPublicProfile
        );
      }

      // Roll back my profile
      if (context?.previousMyProfile !== undefined) {
        queryClient.setQueryData(['profile', currentUserId], context.previousMyProfile);
      }

      // Roll back follow lists
      if (context?.previousFollowLists) {
        for (const [key, data] of context.previousFollowLists) {
          queryClient.setQueryData(key, data);
        }
      }

      Alert.alert(strings.common.error, err.message || strings.social.errors.generic);
    },
    onSettled: (_data, _error, { userId }) => {
      inFlightUsersRef.current.delete(userId);

      // Invalidate relevant queries to guarantee server truth
      void queryClient.invalidateQueries({
        queryKey: ['publicProfile', currentUserId, userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['profile', currentUserId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['publicProfile', currentUserId, currentUserId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['followList'],
      });
    },
  });
}

