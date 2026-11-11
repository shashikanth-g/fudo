import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { GetNotificationsResult } from '../types';

export function mapNotificationErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('not signed in') || msg.includes('28000')) {
      return strings.notifications.errors.notSignedIn;
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('offline')
    ) {
      return strings.notifications.errors.offline;
    }
    return err.message;
  }
  return strings.notifications.errors.generic;
}

/**
 * Fetches paginated notifications for the current authenticated user.
 */
export async function getNotifications(
  pageOffset = 0,
  pageSize = 20
): Promise<GetNotificationsResult[]> {
  try {
    const { data, error } = await supabase.rpc('get_notifications', {
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });

    if (error) {
      throw error;
    }

    return (data as GetNotificationsResult[]) ?? [];
  } catch (err) {
    throw new Error(mapNotificationErrorMessage(err));
  }
}

/**
 * Gets count of unread notifications for the current authenticated user.
 */
export async function getUnreadCount(): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('get_unread_notification_count');

    if (error) {
      throw error;
    }

    return typeof data === 'number' ? data : 0;
  } catch (err) {
    throw new Error(mapNotificationErrorMessage(err));
  }
}

/**
 * Marks specific notification IDs as read, or all notifications if ids is null/undefined.
 */
export async function markRead(ids?: string[] | null): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('mark_notifications_read', {
      p_ids: ids ?? null,
    });

    if (error) {
      throw error;
    }

    return typeof data === 'number' ? data : 0;
  } catch (err) {
    throw new Error(mapNotificationErrorMessage(err));
  }
}

/**
 * Deletes a single notification belonging to the current user.
 */
export async function deleteNotification(id: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('delete_my_notification', {
      p_id: id,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw new Error(mapNotificationErrorMessage(err));
  }
}

