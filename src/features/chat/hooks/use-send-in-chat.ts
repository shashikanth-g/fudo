import { useCallback, useState } from 'react';

export interface SendInChatPreview {
  title: string;
  subtitle?: string;
  thumbnailUrl?: string | null;
}

export interface SendInChatTarget {
  kind: 'post' | 'place';
  postId?: string;
  placeId?: string;
  preview: SendInChatPreview;
}

export function useSendInChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [target, setTarget] = useState<SendInChatTarget | null>(null);

  const openSendInChat = useCallback((newTarget: SendInChatTarget) => {
    setTarget(newTarget);
    setIsOpen(true);
  }, []);

  const closeSendInChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    target,
    openSendInChat,
    closeSendInChat,
  };
}

