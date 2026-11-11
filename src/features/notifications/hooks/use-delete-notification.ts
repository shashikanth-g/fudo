import {
  InfiniteData,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { deleteNotification } from '../api';
import { GetNotificationsResult } from '../types';

interface DeleteNotificationContext {
  previousNotifications?: InfiniteData<GetNotificationsResult[], number>;
  previousUnreadCount?: number;
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const currentUserId = user?.id;

  return useMutation<void, Error, string, DeleteNotificationContext>({
    mutationFn: async (notificationId) => {
      await deleteNotification(notificationId);
    },
    onMutate: async (notificationId) => {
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

      // 3. Determine if the deleted item was unread
      let wasUnread = false;
      if (previousNotifications) {
        for (const page of previousNotifications.pages) {
          const match = page.find((i) => i.notification_id === notificationId);
          if (match && !match.is_read) {
            wasUnread = true;
            break;
          }
        }
      }

      // 4. Optimistically remove from notifications cache
      if (previousNotifications) {
        queryClient.setQueryData<
          InfiniteData<GetNotificationsResult[], number>
        >(['notifications', currentUserId], {
          ...previousNotifications,
          pages: previousNotifications.pages.map((page) =>
            page.filter((item) => item.notification_id !== notificationId)
          ),
        });
      }

      // 5. Lower the unread count if it was unread
      if (wasUnread && typeof previousUnreadCount === 'number') {
        queryClient.setQueryData<number>(
          ['unreadNotificationCount', currentUserId],
          Math.max(0, previousUnreadCount - 1)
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

