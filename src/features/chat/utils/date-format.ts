import { strings } from '@/config';

export function formatChatDateSeparator(dateStr: string): string {
  try {
    const messageDate = new Date(dateStr);
    const now = new Date();

    const isToday =
      messageDate.getDate() === now.getDate() &&
      messageDate.getMonth() === now.getMonth() &&
      messageDate.getFullYear() === now.getFullYear();

    if (isToday) {
      return strings.chat.today;
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);

    const isYesterday =
      messageDate.getDate() === yesterday.getDate() &&
      messageDate.getMonth() === yesterday.getMonth() &&
      messageDate.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
      return strings.chat.yesterday;
    }

    return messageDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year:
        messageDate.getFullYear() !== now.getFullYear()
          ? 'numeric'
          : undefined,
    });
  } catch {
    return '';
  }
}

export function formatMessageTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

