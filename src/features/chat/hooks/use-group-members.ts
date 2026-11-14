import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getGroupMembers } from '../api';
import { GroupMemberItem } from '../types';

export function useGroupMembers(conversationId: string | null | undefined) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<GroupMemberItem[], Error>({
    queryKey: ['chat', 'group-members', userId, conversationId],
    queryFn: async () => {
      if (!conversationId) return [];
      return getGroupMembers(conversationId);
    },
    enabled: Boolean(userId && conversationId),
    staleTime: 1000 * 30,
  });
}

