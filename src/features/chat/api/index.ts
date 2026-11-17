import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationListItem,
  ConversationMemberWithProfile,
  ConversationReadItem,
  ConversationRow,
  GroupCandidateItem,
  GroupMemberItem,
  MemberProfileSummary,
  ShareDestinationItem,
  ShareDestinationResult,
  ShareRecipientResult,
  ShareTargetItem,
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
    if (msg.includes('that post is not available')) {
      return strings.chat.errors.postNoLongerAvailable;
    }
    if (msg.includes('that place is not available')) {
      return strings.chat.errors.placeNotAvailable;
    }
    if (msg.includes('choose between 1 and 5 people')) {
      return strings.chat.errors.choose1To5People;
    }
    if (msg.includes('could not send')) {
      return strings.chat.errors.couldNotSend;
    }
    if (msg.includes('message not found')) {
      return strings.chat.errors.messageNotFound;
    }
    if (msg.includes('give the group a name')) {
      return strings.chat.errors.groupNameRequired;
    }
    if (msg.includes('choose between 1 and 19 people')) {
      return strings.chat.errors.choose1To19People;
    }
    if (msg.includes('you can only add people who follow you back')) {
      return strings.chat.errors.onlyMutualFollowsCanBeAdded;
    }
    if (msg.includes('you cannot add this account') || msg.includes("can't add this account")) {
      return strings.chat.errors.cannotAddAccount;
    }
    if (msg.includes('daily group limit reached')) {
      return strings.chat.errors.dailyGroupLimitReached;
    }
    if (msg.includes('groups can have up to 20 members')) {
      return strings.chat.errors.groupsMax20Members;
    }
    if (msg.includes('only group admins can do that')) {
      return strings.chat.errors.onlyAdminsAllowed;
    }
    if (msg.includes('use leave to exit the group')) {
      return strings.chat.errors.useLeaveToExitGroup;
    }
    if (msg.includes('that person is not in the group')) {
      return strings.chat.errors.personNotInGroup;
    }
    if (msg.includes('a group needs at least one admin')) {
      return strings.chat.errors.groupNeedsAtLeastOneAdmin;
    }
    if (msg.includes('this is not a group')) {
      return strings.chat.errors.notAGroup;
    }
    if (msg.includes('group photos must be uploaded through fudo')) {
      return strings.chat.errors.groupPhotosMustBeUploadedThroughFudo;
    }
    if (msg.includes('choose 2 to 5 places')) {
      return strings.chat.errors.choose2To5Places;
    }
    if (msg.includes('one of those places is not available')) {
      return strings.chat.errors.placeNotAvailableAnyMore;
    }
    if (msg.includes('choose a time between 15 minutes and 24 hours')) {
      return strings.chat.errors.chooseTime15mTo24h;
    }
    if (msg.includes('too many votes started today')) {
      return strings.chat.errors.tooManyVotesToday;
    }
    if (msg.includes('this group already has 3 open votes')) {
      return strings.chat.errors.groupHas3OpenVotes;
    }
    if (msg.includes('votes are for group chats')) {
      return strings.chat.errors.votesForGroupChats;
    }
    if (msg.includes('this vote has ended')) {
      return strings.chat.errors.voteEnded;
    }
    if (msg.includes('that option does not exist')) {
      return strings.chat.errors.optionDoesNotExist;
    }
    if (msg.includes('that vote does not exist')) {
      return strings.chat.errors.voteDoesNotExist;
    }
    if (msg.includes('only the creator or a group admin can end a vote')) {
      return strings.chat.errors.onlyCreatorOrAdminCanEndVote;
    }
    if (msg.includes('this vote has already ended')) {
      return strings.chat.errors.voteAlreadyEnded;
    }
    if (msg.includes('title is too long')) {
      return strings.chat.errors.titleTooLong;
    }
    if (
      msg.includes('cannot send messages to this conversation') ||
      msg.includes('you are not part of this conversation') ||
      msg.includes('you left this group')
    ) {
      return strings.chat.errors.noLongerInGroup;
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
 * Friendly error mapping for individual recipient results during batch sharing.
 */
export function mapShareRecipientError(rawError: string | null | undefined): string {
  if (!rawError) return strings.chat.errors.generic;
  const msg = rawError.toLowerCase();
  if (
    msg.includes('cannot message this account') ||
    msg.includes("can't message this account") ||
    msg.includes("can't message this person")
  ) {
    return strings.chat.errors.cannotMessagePerson;
  }
  if (
    msg.includes('wait for them to accept your request') ||
    msg.includes("haven't accepted your request yet") ||
    msg.includes("haven't accepted")
  ) {
    return strings.chat.errors.havenNotAccepted;
  }
  if (msg.includes('too many messages, slow down') || msg.includes('too many messages')) {
    return strings.chat.errors.tooManyMessages;
  }
  if (
    msg.includes('that post is not available') ||
    msg.includes('post is no longer available')
  ) {
    return strings.chat.errors.postNoLongerAvailable;
  }
  if (msg.includes('that place is not available')) {
    return strings.chat.errors.placeNotAvailable;
  }
  if (msg.includes('choose between 1 and 5 people')) {
    return strings.chat.errors.choose1To5People;
  }
  if (msg.includes('could not send') || msg.includes("couldn't send")) {
    return strings.chat.errors.couldNotSend;
  }
  if (msg.includes('message not found')) {
    return strings.chat.errors.messageNotFound;
  }
  if (
    msg.includes('you left this group') ||
    msg.includes('no longer in this group') ||
    msg.includes('cannot send messages to this conversation') ||
    msg.includes("can't send messages to this conversation")
  ) {
    return strings.chat.errors.noLongerInGroup;
  }
  if (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('offline')
  ) {
    return strings.chat.errors.offline;
  }
  return rawError;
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

    if (error) {
      if (__DEV__) {
        console.warn('[markRead] conversation, error:', conversationId, error.message);
      }
      throw error;
    }
    if (__DEV__) {
      console.warn('[markRead] conversation, ok:', conversationId);
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[markRead] conversation, error:', conversationId, err);
    }
    throw err;
  }
}

/**
 * Fetches last read timestamps for other active members in a conversation.
 */
export async function getConversationReads(
  conversationId: string
): Promise<ConversationReadItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_conversation_reads', {
      p_conversation_id: conversationId,
    });

    if (error) throw error;
    return (data ?? []) as ConversationReadItem[];
  } catch (err) {
    if (__DEV__) {
      console.warn('[ChatAPI] getConversationReads error:', err);
    }
    return [];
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

/**
 * Discovers candidate recipients for sharing (people followed or active direct chats).
 */
export async function getShareTargets(
  query?: string | null,
  pageOffset = 0,
  pageSize = 30
): Promise<ShareTargetItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_share_targets', {
      p_query: query?.trim() ? query.trim() : null,
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });
    if (error) throw error;
    return (data as ShareTargetItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

export interface ShareToUsersPayload {
  userIds: string[];
  kind: 'post' | 'place';
  postId?: string | null;
  placeId?: string | null;
  body?: string | null;
}

/**
 * Batches sharing a post or place to between 1 and 5 recipients.
 * Returns per-recipient results ({ target_user_id, ok, error, conversation_id }).
 */
export async function shareToUsers({
  userIds,
  kind,
  postId,
  placeId,
  body,
}: ShareToUsersPayload): Promise<ShareRecipientResult[]> {
  try {
    const { data, error } = await supabase.rpc('share_to_users', {
      p_user_ids: userIds,
      p_kind: kind,
      p_post_id: postId ?? null,
      p_place_id: placeId ?? null,
      p_body: body?.trim() ? body.trim() : null,
    });
    if (error) throw error;
    return (data as ShareRecipientResult[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Deletes/unsends caller's own message and recomputes conversation state.
 */
export async function deleteMyMessage(messageId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('delete_my_message', {
      p_message_id: messageId,
    });
    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Checks whether the current user is an admin of the specified group conversation.
 */
export async function isGroupAdmin(conversationId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('is_group_admin', {
      p_conversation_id: conversationId,
    });
    if (error) throw error;
    return Boolean(data);
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Creates a new group conversation with 1 to 19 members.
 * Returns the created conversation ID.
 */
export async function createGroup(
  title: string,
  userIds: string[]
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('create_group', {
      p_title: title.trim(),
      p_user_ids: userIds,
    });
    if (error) throw error;
    if (!data) throw new Error(strings.chat.errors.generic);
    return data as string;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Adds members to an existing group conversation.
 * Returns the number of members added.
 */
export async function addGroupMembers(
  conversationId: string,
  userIds: string[]
): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('add_group_members', {
      p_conversation_id: conversationId,
      p_user_ids: userIds,
    });
    if (error) throw error;
    return (data as number) ?? 0;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Removes an active member from the group.
 */
export async function removeGroupMember(
  conversationId: string,
  userId: string
): Promise<void> {
  try {
    const { error } = await supabase.rpc('remove_group_member', {
      p_conversation_id: conversationId,
      p_user_id: userId,
    });
    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Sets or removes admin role for a group member.
 */
export async function setGroupAdmin(
  conversationId: string,
  userId: string,
  admin: boolean
): Promise<void> {
  try {
    const { error } = await supabase.rpc('set_group_admin', {
      p_conversation_id: conversationId,
      p_user_id: userId,
      p_admin: admin,
    });
    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Renames a group conversation.
 */
export async function renameGroup(
  conversationId: string,
  title: string
): Promise<void> {
  try {
    const { error } = await supabase.rpc('rename_group', {
      p_conversation_id: conversationId,
      p_title: title.trim(),
    });
    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Returns all active members of a group conversation.
 */
export async function getGroupMembers(
  conversationId: string
): Promise<GroupMemberItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_group_members', {
      p_conversation_id: conversationId,
    });
    if (error) throw error;
    return (data as GroupMemberItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Discovers candidates for adding to a group (mutual follows not blocked).
 */
export async function getGroupCandidates(
  conversationId?: string | null,
  query?: string | null,
  pageOffset = 0,
  pageSize = 30
): Promise<GroupCandidateItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_group_candidates', {
      p_conversation_id: conversationId ?? null,
      p_query: query?.trim() ? query.trim() : null,
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });
    if (error) throw error;
    return (data as GroupCandidateItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Fetches basic conversation details (kind, title, avatar_url).
 */
export async function getConversationDetails(
  conversationId: string
): Promise<ConversationRow | null> {
  try {
    const { data, error } = await supabase
      .from('conversations')
      .select('id, kind, title, direct_key, created_by, created_at, last_message_at, last_message_preview, avatar_url')
      .eq('id', conversationId)
      .maybeSingle();

    if (error) throw error;
    return (data as ConversationRow) ?? null;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

export const getConversationInfo = getConversationDetails;

/**
 * Sets or removes the group photo.
 */
export async function setGroupPhoto(
  conversationId: string,
  avatarUrl: string | null
): Promise<void> {
  try {
    const { error } = await supabase.rpc('set_group_photo', {
      p_conversation_id: conversationId,
      p_avatar_url: avatarUrl,
    });
    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Discovers share destinations (users and active groups).
 */
export async function getShareDestinations(
  query?: string | null,
  pageOffset = 0,
  pageSize = 30
): Promise<ShareDestinationItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_share_destinations', {
      p_query: query?.trim() ? query.trim() : null,
      p_page_size: pageSize,
      p_page_offset: pageOffset,
    });
    if (error) throw error;
    return (data as ShareDestinationItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

export interface ShareToDestinationsPayload {
  userIds: string[];
  conversationIds: string[];
  kind: 'post' | 'place';
  postId?: string | null;
  placeId?: string | null;
  body?: string | null;
}

/**
 * Shares a post or place across 1 to 5 total destinations (users and groups).
 */
export async function shareToDestinations({
  userIds,
  conversationIds,
  kind,
  postId,
  placeId,
  body,
}: ShareToDestinationsPayload): Promise<ShareDestinationResult[]> {
  try {
    const { data, error } = await supabase.rpc('share_to_destinations', {
      p_user_ids: userIds,
      p_conversation_ids: conversationIds,
      p_kind: kind,
      p_post_id: postId ?? null,
      p_place_id: placeId ?? null,
      p_body: body?.trim() ? body.trim() : null,
    });
    if (error) throw error;
    return (data as ShareDestinationResult[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

export * from './polls';

