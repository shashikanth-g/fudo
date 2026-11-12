import {
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationKind,
  ConversationListItem,
  ConversationMemberRole,
  ConversationMemberRow,
  ConversationMemberState,
  ConversationRow,
  MessageKind,
  MessageRow,
  MessageStatus,
  UserBlockRow,
} from '@/types/database';

export type {
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationKind,
  ConversationListItem,
  ConversationMemberRole,
  ConversationMemberRow,
  ConversationMemberState,
  ConversationRow,
  MessageKind,
  MessageRow,
  MessageStatus,
  UserBlockRow,
};

/**
 * Optimistic chat message item extending server response
 */
export interface OptimisticChatMessageItem extends ChatMessageItem {
  sendingStatus?: 'sending' | 'sent' | 'failed';
  tempId?: string;
  clientError?: string;
}

/**
 * Joined profile row from conversation_members select
 */
export interface MemberProfileSummary {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
}

/**
 * Conversation member item returned by getMyMembership
 */
export interface ConversationMemberWithProfile {
  state: ConversationMemberState;
  requested_by: string | null;
  user_id: string;
  profiles: MemberProfileSummary | null;
}

/**
 * Parsed conversation membership context
 */
export interface ConversationMembershipContext {
  myMembership: ConversationMemberWithProfile | null;
  otherMember: ConversationMemberWithProfile | null;
  isPendingIncoming: boolean;
  isPendingOutgoing: boolean;
  isActive: boolean;
}
