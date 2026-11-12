let currentActiveConversationId: string | null = null;

export function setActiveConversationId(id: string | null): void {
  currentActiveConversationId = id;
}

export function getActiveConversationId(): string | null {
  return currentActiveConversationId;
}

