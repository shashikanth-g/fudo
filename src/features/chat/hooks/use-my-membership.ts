import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { getMyMembership } from '../api';
import { ConversationMembershipContext } from '../types';

export function useMyMembership(conversationId: string) {
  const { user } = useSession();
  const userId = user?.id;

  return useQuery<ConversationMembershipContext, Error>({
    queryKey: ['chat', 'membership', userId, conversationId],
    queryFn: async () => {
      const rows = await getMyMembership(conversationId);
      const myMembership = rows.find(r => r.user_id === userId) ?? null;
      const otherMember = rows.find(r => r.user_id !== userId) ?? null;

      const isPendingIncoming =
        myMembership?.state === 'pending' &&
        myMembership.requested_by !== userId;

      const isPendingOutgoing =
        otherMember?.state === 'pending' &&
        otherMember.requested_by === userId;

      const isActive = myMembership?.state === 'active';

      return {
        myMembership,
        otherMember,
        isPendingIncoming,
        isPendingOutgoing,
        isActive,
      };
    },
    enabled: Boolean(userId && conversationId),
    staleTime: 1000 * 10,
  });
}

