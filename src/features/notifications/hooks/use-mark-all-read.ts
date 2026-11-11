import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { markRead } from '../api';
import { GetNotificationsResult } from '../types';

interface MarkAllReadContext {
  previousNotifications?: InfiniteData<GetNotificationsResult[], number>;
  previousUnreadCount?: number;
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const currentUserId = user?.id;

  return useMutation<number, Error, void, MarkAllReadContext>({
    mutationFn: async () => {
      return await markRead(null);
    },
    onMutate: async () => {
      if (!currentUserId) return {};

      // 1. Cancel ongoing queries
      await queryClient.cancelQueries({
        queryKey: ['notifications', currentUserId],
      });
      await queryClient.cancelQueries({
        queryKey: ['unreadNotificationCount', currentUserId],
      });

      // 2. Snapshot current state
      const previousNotifications = queryClient.getQueryData<
        InfiniteData<GetNotificationsResult[], number>
      >(['notifications', currentUserId]);

      const previousUnreadCount = queryClient.getQueryData<number>([
        'unreadNotificationCount',
        currentUserId,
      ]);

      // 3. Optimistically mark all items as read
      if (previousNotifications) {
        queryClient.setQueryData<
          InfiniteData<GetNotificationsResult[], number>
        >(['notifications', currentUserId], {
          ...previousNotifications,
          pages: previousNotifications.pages.map((page) =>
            page.map((item) => ({ ...item, is_read: true }))
          ),
        });
      }

      // 4. Optimistically set unread count to 0
      queryClient.setQueryData<number>(
        ['unreadNotificationCount', currentUserId],
        0
      );

      return { previousNotifications, previousUnreadCount };
    },
    onError: (_err, _vars, context) => {
      if (!currentUserId || !context) return;
      if (context.previousNotifications) {
        queryClient.setQueryData(
          ['notifications', currentUserId],
          context.previousNotifications
        );
      }
      if (typeof context.previousUnreadCount === 'number') {
        queryClient.setQueryData(
          ['unreadNotificationCount', currentUserId],
          context.previousUnreadCount
        );
      }
    },
    onSettled: () => {
      if (!currentUserId) return;
      void queryClient.invalidateQueries({
        queryKey: ['unreadNotificationCount', currentUserId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['notifications', currentUserId],
      });
    },
  });
}

