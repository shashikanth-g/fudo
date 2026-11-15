import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import {
  addGroupMembers,
  createGroup,
  getConversationDetails,
  removeGroupMember,
  renameGroup,
  setGroupAdmin,
  setGroupPhoto,
} from '../api';
import { ConversationRow } from '../types';

export function useConversationInfo(conversationId: string | null | undefined) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<ConversationRow | null, Error>({
    queryKey: ['chat', 'conversation-info', userId, conversationId],
    queryFn: async () => {
      if (!conversationId) return null;
      return getConversationDetails(conversationId);
    },
    enabled: Boolean(userId && conversationId),
    staleTime: 1000 * 30,
  });
}

export const useConversationDetails = useConversationInfo;

export function useSetGroupPhoto(conversationId: string | null | undefined) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async (avatarUrl: string | null) => {
      if (!conversationId) throw new Error('Missing conversation ID');
      return setGroupPhoto(conversationId, avatarUrl);
    },
    onSuccess: () => {
      if (!userId || !conversationId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversation-info', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversation-details', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId, conversationId],
      });
    },
  });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({
      title,
      userIds,
    }: {
      title: string;
      userIds: string[];
    }) => {
      return createGroup(title, userIds);
    },
    onSuccess: (newConversationId) => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'unread-count', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-members', userId, newConversationId],
      });
    },
  });
}

export function useAddMembers(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ userIds }: { userIds: string[] }) => {
      return addGroupMembers(conversationId, userIds);
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-members', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-candidates', userId, conversationId],
      });
    },
  });
}

export function useRemoveMember(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ targetUserId }: { targetUserId: string }) => {
      return removeGroupMember(conversationId, targetUserId);
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-members', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'messages', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-candidates', userId, conversationId],
      });
    },
  });
}

export function useSetAdmin(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({
      targetUserId,
      admin,
    }: {
      targetUserId: string;
      admin: boolean;
    }) => {
      return setGroupAdmin(conversationId, targetUserId, admin);
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'group-members', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
    },
  });
}

export function useRenameGroup(conversationId: string) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ title }: { title: string }) => {
      return renameGroup(conversationId, title);
    },
    onSuccess: () => {
      if (!userId) return;
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversations', userId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'conversation-details', userId, conversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['chat', 'membership', userId, conversationId],
      });
    },
  });
}

