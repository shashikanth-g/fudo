import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { markRead } from '../api';
import { GetNotificationsResult } from '../types';

interface MarkReadContext {
  previousNotifications?: InfiniteData<GetNotificationsResult[], number>;
  previousUnreadCount?: number;
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const currentUserId = user?.id;

  return useMutation<number, Error, string | string[], MarkReadContext>({
    mutationFn: async (targetIds) => {
      const ids = Array.isArray(targetIds) ? targetIds : [targetIds];
      return await markRead(ids);
    },
    onMutate: async (targetIds) => {
      if (!currentUserId) return {};

      const ids = Array.isArray(targetIds) ? targetIds : [targetIds];
      const targetSet = new Set(ids);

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

      // 3. Count how many of the targets were actually unread
      let unreadMarked = 0;
      if (previousNotifications) {
        for (const page of previousNotifications.pages) {
          for (const item of page) {
            if (targetSet.has(item.notification_id) && !item.is_read) {
              unreadMarked += 1;
            }
          }
        }
      }

      // 4. Optimistically mark items as read in notifications cache
      if (previousNotifications) {
        queryClient.setQueryData<
          InfiniteData<GetNotificationsResult[], number>
        >(['notifications', currentUserId], {
          ...previousNotifications,
          pages: previousNotifications.pages.map((page) =>
            page.map((item) =>
              targetSet.has(item.notification_id)
                ? { ...item, is_read: true }
                : item
            )
          ),
        });
      }

      // 5. Optimistically lower the unread count
      if (typeof previousUnreadCount === 'number' && unreadMarked > 0) {
        queryClient.setQueryData<number>(
          ['unreadNotificationCount', currentUserId],
          Math.max(0, previousUnreadCount - unreadMarked)
        );
      }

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

