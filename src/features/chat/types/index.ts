import {
  AddGroupMembersParams,
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationKind,
  ConversationListItem,
  ConversationMemberRole,
  ConversationMemberRow,
  ConversationMemberState,
  ConversationRow,
  CreateGroupParams,
  DeleteMyMessageParams,
  GetGroupCandidatesParams,
  GetGroupMembersParams,
  GetShareDestinationsParams,
  GetShareTargetsParams,
  GroupCandidateItem,
  GroupMemberItem,
  IsGroupAdminParams,
  MessageKind,
  MessageRow,
  MessageStatus,
  RemoveGroupMemberParams,
  RenameGroupParams,
  SetGroupAdminParams,
  SetGroupPhotoParams,
  ShareDestinationItem,
  ShareDestinationKind,
  ShareDestinationResult,
  ShareKind,
  ShareRecipientResult,
  ShareTargetItem,
  ShareToDestinationsParams,
  ShareToUsersParams,
  SystemEvent,
  UserBlockRow,
  ClosePollParams,
  ConversationReadItem,
  CreatePollParams,
  GetConversationReadsParams,
  GetPollItem,
  GetPollParams,
  GetPollVotersParams,
  PollIsOpenParams,
  PollOptionRow as PollOptionTableRow,
  PollRow,
  PollStatus,
  PollVoteRow,
  PollVoterItem,
} from '@/types/database';

export type {
  AddGroupMembersParams,
  BlockedUserItem,
  ChatMessageItem,
  ConversationFilter,
  ConversationKind,
  ConversationListItem,
  ConversationMemberRole,
  ConversationMemberRow,
  ConversationMemberState,
  ConversationRow,
  CreateGroupParams,
  DeleteMyMessageParams,
  GetGroupCandidatesParams,
  GetGroupMembersParams,
  GetShareDestinationsParams,
  GetShareTargetsParams,
  GroupCandidateItem,
  GroupMemberItem,
  IsGroupAdminParams,
  MessageKind,
  MessageRow,
  MessageStatus,
  RemoveGroupMemberParams,
  RenameGroupParams,
  SetGroupAdminParams,
  SetGroupPhotoParams,
  ShareDestinationItem,
  ShareDestinationKind,
  ShareDestinationResult,
  ShareKind,
  ShareRecipientResult,
  ShareTargetItem,
  ShareToDestinationsParams,
  ShareToUsersParams,
  SystemEvent,
  UserBlockRow,
  ClosePollParams,
  ConversationReadItem,
  CreatePollParams,
  GetConversationReadsParams,
  GetPollItem,
  GetPollParams,
  GetPollVotersParams,
  PollIsOpenParams,
  PollOptionTableRow,
  PollRow,
  PollStatus,
  PollVoteRow,
  PollVoterItem,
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

export type { ConversationReadItem, GetConversationReadsParams };

