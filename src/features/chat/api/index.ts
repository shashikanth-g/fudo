import { ChatConversation, ChatQuery, PaginatedResponse } from '../types';

/**
 * Data access layer for chat conversations.
 * Decoupled from UI to enable swapping real-time chat backends.
 */
export async function fetchConversations(
  _params: ChatQuery
): Promise<PaginatedResponse<ChatConversation>> {
  return {
    data: [],
    page: 1,
    pageSize: 10,
    hasMore: false,
    total: 0,
  };
}
