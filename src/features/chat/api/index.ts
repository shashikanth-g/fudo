import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationListItem,
  ConversationMemberWithProfile,
  MemberProfileSummary,
} from '../types';

/**
 * Friendly error mapping for chat operations.
 */
export function mapChatErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes('not signed in') || msg.includes('28000')) {
      return strings.chat.errors.notSignedIn;
    }
    if (msg.includes('cannot message yourself')) {
      return strings.chat.errors.cannotMessageSelf;
    }
    if (msg.includes('cannot message this account') || msg.includes("can't message this account")) {
      return strings.chat.errors.cannotMessageAccount;
    }
    if (msg.includes('wait for them to accept your request')) {
      return strings.chat.errors.waitToAccept;
    }
    if (msg.includes('too many messages, slow down') || msg.includes('too many messages')) {
      return strings.chat.errors.tooManyMessages;
    }
    if (msg.includes('you are not part of this conversation')) {
      return strings.chat.errors.notPartOfConversation;
    }
    if (msg.includes('that account does not exist')) {
      return strings.chat.errors.accountDoesNotExist;
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('offline')
    ) {
      return strings.chat.errors.offline;
    }
    return err.message;
  }
  return strings.chat.errors.generic;
}

/**
 * Fetches paginated conversations for the current user.
 */
export async function getConversations(
  filter: ConversationFilter = 'inbox',
  pageOffset = 0,
  pageSize = 20
): Promise<ConversationListItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_conversations', {
      p_filter: filter,
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });

    if (error) throw error;
    return (data as ConversationListItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Fetches cursor-paginated messages for a conversation, newest first.
 * p_before is the ISO timestamp of the oldest message already loaded.
 */
export async function getMessages(
  conversationId: string,
  before?: string | null,
  pageSize = 30
): Promise<ChatMessageItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_messages', {
      p_conversation_id: conversationId,
      p_page_size: pageSize,
      p_before: before ?? null,
    });

    if (error) throw error;
    return (data as ChatMessageItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Starts or retrieves a direct conversation with a target user.
 */
export async function startDirectConversation(userId: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('start_direct_conversation', {
      p_user_id: userId,
    });

    if (error) throw error;
    if (!data) throw new Error(strings.chat.errors.generic);
    return data as string;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Sends a text message to a conversation.
 */
export async function sendMessage(
  conversationId: string,
  body: string
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('send_message', {
      p_conversation_id: conversationId,
      p_kind: 'text',
      p_body: body,
      p_post_id: null,
      p_place_id: null,
    });

    if (error) throw error;
    if (!data) throw new Error(strings.chat.errors.generic);
    return data as string;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Accepts or declines an incoming direct message request.
 */
export async function respondToRequest(
  conversationId: string,
  accept: boolean
): Promise<void> {
  try {
    const { error } = await supabase.rpc('respond_to_request', {
      p_conversation_id: conversationId,
      p_accept: accept,
    });

    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Marks conversation as read for the current user.
 */
export async function markRead(conversationId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('mark_conversation_read', {
      p_conversation_id: conversationId,
    });

    if (error) throw error;
  } catch (err) {
    // Non-fatal, swallow or log error
    if (__DEV__) {
      console.warn('[ChatAPI] markRead error:', err);
    }
  }
}

/**
 * Leaves a conversation (hiding it from inbox).
 */
export async function leaveConversation(conversationId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('leave_conversation', {
      p_conversation_id: conversationId,
    });

    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Blocks or unblocks a user.
 */
export async function setUserBlock(
  userId: string,
  block: boolean
): Promise<void> {
  try {
    const { error } = await supabase.rpc('set_user_block', {
      p_user_id: userId,
      p_block: block,
    });

    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Fetches paginated blocked users.
 */
export async function getBlockedUsers(
  pageOffset = 0,
  pageSize = 30
): Promise<BlockedUserItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_blocked_users', {
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });

    if (error) throw error;
    return (data as BlockedUserItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Gets count of unread chats for the current user.
 */
export async function getUnreadChatCount(): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('get_unread_chat_count');
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Gets count of pending message requests for the current user.
 */
export async function getRequestCount(): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('get_request_count');
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Gets membership rows and profile details for a conversation using two safe queries.
 */
export async function getMyMembership(
  conversationId: string
): Promise<ConversationMemberWithProfile[]> {
  try {
    // 1. Fetch raw membership rows
    const { data: members, error: membersError } = await supabase
      .from('conversation_members')
      .select('state, requested_by, user_id')
      .eq('conversation_id', conversationId);

    if (membersError) {
      if (__DEV__) {
        console.warn('[getMyMembership] members query error:', membersError);
      }
      throw membersError;
    }

    const rawMembers = members ?? [];
    const userIds = rawMembers.map(m => m.user_id).filter(Boolean);
    const profilesMap = new Map<string, MemberProfileSummary>();

    // 2. Fetch profiles for all members
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, is_verified')
        .in('id', userIds);

      if (profilesError) {
        if (__DEV__) {
          console.warn('[getMyMembership] profiles query error:', profilesError);
        }
      } else if (profiles) {
        for (const p of profiles) {
          profilesMap.set(p.id, p as MemberProfileSummary);
        }
      }
    }

    const result: ConversationMemberWithProfile[] = rawMembers.map(m => ({
      state: m.state,
      requested_by: m.requested_by,
      user_id: m.user_id,
      profiles: profilesMap.get(m.user_id) ?? null,
    }));

    if (__DEV__) {
      console.warn('[getMyMembership] raw result for', conversationId, ':', result);
    }

    return result;
  } catch (err) {
    if (__DEV__) {
      console.warn('[getMyMembership] caught error:', err);
    }
    throw new Error(mapChatErrorMessage(err));
  }
}
