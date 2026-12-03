/**
 * Database schema TypeScript definitions for Fudo (Supabase / PostgreSQL)
 * Strict typing adhering to PROJECT_RULES.md (no any).
 */

export type AccountType = 'user' | 'owner';

export type PlaceType =
  | 'street_food'
  | 'restaurant'
  | 'cafe'
  | 'resto_bar'
  | 'bakery_desserts'
  | 'beverages'
  | 'fast_food';

export type PriceTier = 1 | 2 | 3 | 4 | 5;

export type DietType = 'veg' | 'non_veg' | 'both';

export type PlaceStatus = 'pending' | 'approved' | 'rejected';

export type ClaimStatus = 'pending' | 'approved' | 'rejected';

export type FavouriteListType = 'want_to_visit' | 'visited';

export interface PlaceTimings {
  open?: string;
  close?: string;
  days?: string[];
  [key: string]: unknown;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  account_type: AccountType;
  is_verified: boolean;
  followers_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface Admin {
  user_id: string;
  created_at: string;
}

export interface Place {
  id: string;
  name: string;
  place_type: PlaceType;
  description: string | null;
  address: string | null;
  location: string; // PostGIS geography point binary/WKT
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  timings: PlaceTimings | null;
  owner_id: string | null;
  created_by: string | null;
  status: PlaceStatus;
  source: string | null;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlaceClaim {
  id: string;
  place_id: string;
  user_id: string;
  status: ClaimStatus;
  note: string | null;
  contact_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Dish {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface PlaceDish {
  place_id: string;
  dish_id: string;
  price_tier: PriceTier | null;
  is_popular: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlaceDishWithDetails {
  dish_id: string;
  name: string;
  price_tier: PriceTier | null;
  is_popular: boolean;
}

export interface Review {
  id: string;
  place_id: string;
  user_id: string;
  rating: number;
  taste: number | null;
  value: number | null;
  hygiene: number | null;
  body: string | null;
  media_urls: string[];
  created_at: string;
  updated_at: string;
}

export interface ReviewReply {
  review_id: string;
  place_owner_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface Favourite {
  user_id: string;
  place_id: string;
  list_type: FavouriteListType;
  created_at: string;
}

export interface Follow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface FollowsTable {
  Row: Follow;
  Insert: Omit<Follow, 'created_at'> & { created_at?: string };
  Update: Partial<Omit<Follow, 'follower_id' | 'following_id'>>;
}

/**
 * search_places RPC Parameters (Search v2)
 */
export interface SearchPlacesParams {
  q?: string | null;
  lat?: number | null;
  lng?: number | null;
  radius_m?: number;
  types?: PlaceType[] | null;
  tiers?: PriceTier[] | null;
  min_rating?: number;
  page_size?: number;
  page_offset?: number;
  diets?: DietType[] | null;
  open_now?: boolean;
}

/**
 * search_places RPC Result Row (Search v2)
 */
export interface SearchPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  rating_avg: number;
  rating_count: number;
  distance_m: number | null;
  quality_score: number;
  is_owner_verified: boolean;
  is_open: boolean | null;
  place_lat: number | null;
  place_lng: number | null;
}

/**
 * search_suggestions RPC Types
 */
export type SearchSuggestionKind = 'dish' | 'place';

export interface SearchSuggestionResult {
  kind: SearchSuggestionKind;
  label: string;
}

export interface SearchSuggestionsParams {
  q: string;
  max_items?: number;
}

/**
 * is_open_now Helper Parameters
 */
export interface IsOpenNowParams {
  timings: PlaceTimings | null;
  at_time?: string;
}

/**
 * get_place_details RPC Types
 */
export interface GetPlaceDetailsParams {
  p_place_id: string;
}

export interface GetPlaceDetailsResult {
  id: string;
  name: string;
  place_type: PlaceType;
  description: string | null;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  timings: PlaceTimings | null;
  status: PlaceStatus;
  rating_avg: number;
  rating_count: number;
  avg_taste: number | null;
  avg_value: number | null;
  avg_hygiene: number | null;
  is_open: boolean | null;
  is_owner_verified: boolean;
  has_owner: boolean;
  place_lat: number | null;
  place_lng: number | null;
  is_mine: boolean;
}

/**
 * get_place_reviews RPC Types
 */
export interface GetPlaceReviewsParams {
  p_place_id: string;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GetPlaceReviewsResult {
  id: string;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_reviewer_verified: boolean;
  rating: number;
  taste: number | null;
  value: number | null;
  hygiene: number | null;
  body: string | null;
  media_urls: string[];
  created_at: string;
  reply_body: string | null;
  reply_at: string | null;
}

/**
 * get_my_favourites RPC Types
 */
export interface GetMyFavouritesParams {
  p_list_type?: FavouriteListType | null;
  p_lat?: number | null;
  p_lng?: number | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GetMyFavouritesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  rating_avg: number;
  rating_count: number;
  is_open: boolean | null;
  is_owner_verified: boolean;
  place_lat: number | null;
  place_lng: number | null;
  distance_m: number | null;
  list_type: FavouriteListType;
  saved_at: string;
}

/**
 * find_similar_places RPC Types
 */
export interface FindSimilarPlacesParams {
  p_name: string;
  p_lat: number;
  p_lng: number;
  p_radius_m?: number;
}

export interface FindSimilarPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  distance_m: number;
  has_owner: boolean;
}

/**
 * submit_place RPC Types
 */
export interface SubmitPlaceParams {
  p_name: string;
  p_place_type: PlaceType;
  p_lat: number;
  p_lng: number;
  p_address?: string | null;
  p_description?: string | null;
  p_price_tier?: PriceTier | null;
  p_diet_type?: DietType | null;
  p_cover_url?: string | null;
  p_timings?: PlaceTimings | null;
}

/**
 * claim_place RPC Types
 */
export interface ClaimPlaceParams {
  p_place_id: string;
  p_note: string;
  p_contact_phone?: string | null;
}

/**
 * User places and claims management types
 */
export interface MyPlaceItem {
  id: string;
  name: string;
  place_type: PlaceType;
  status: PlaceStatus;
  owner_id: string | null;
  cover_url: string | null;
  created_at: string;
}

export interface MyClaimItem {
  id: string;
  place_id: string;
  status: ClaimStatus;
  note: string | null;
  contact_phone: string | null;
  created_at: string;
  place_name: string;
  place_cover_url: string | null;
}

/**
 * Admin Backend Types (Migration 013)
 */
export interface AdminAction {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  note: string | null;
  created_at: string;
}

export interface AdminOverviewResult {
  pending_places: number;
  pending_claims: number;
  approved_places: number;
  total_users: number;
  owner_accounts: number;
  verified_owners: number;
  total_reviews: number;
  reviews_last_7_days: number;
}

export interface AdminListPendingPlacesParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminListPendingPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  description: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  place_lat: number | null;
  place_lng: number | null;
  created_at: string;
  submitter_id: string | null;
  submitter_username: string | null;
  submitter_display_name: string | null;
  submitter_account_type: AccountType | null;
  possible_duplicates: number;
}

export interface AdminListClaimsParams {
  p_status?: ClaimStatus;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminListClaimsResult {
  id: string;
  status: ClaimStatus;
  note: string | null;
  contact_phone: string | null;
  created_at: string;
  place_id: string;
  place_name: string;
  place_address: string | null;
  claimant_id: string;
  claimant_username: string;
  claimant_display_name: string | null;
  claimant_is_verified: boolean;
}

export interface AdminListPlacesParams {
  p_query?: string | null;
  p_status?: PlaceStatus | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminListPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  status: PlaceStatus;
  owner_id: string | null;
  owner_username: string | null;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  created_by: string | null;
  source: string | null;
}

export interface AdminListOwnersParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminListOwnersResult {
  id: string;
  username: string;
  display_name: string | null;
  is_verified: boolean;
  owned_places_count: number;
  created_at: string;
}

export type AdminPlaceDecision = 'approve' | 'reject' | 'reopen';

export interface AdminReviewPlaceParams {
  p_place_id: string;
  p_decision: AdminPlaceDecision;
  p_reason?: string | null;
}

export type AdminClaimDecision = 'approve' | 'reject';

export interface AdminReviewClaimParams {
  p_claim_id: string;
  p_decision: AdminClaimDecision;
  p_verify?: boolean;
  p_reason?: string | null;
}

export interface AdminSetVerifiedParams {
  p_profile_id: string;
  p_verified: boolean;
  p_reason?: string | null;
}

export interface AdminListActionsParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminListActionsResult {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  note: string | null;
  created_at: string;
  admin_username: string;
}

/**
 * 014_owner_tools.sql RPC Types
 */

export interface OwnerSaveDishParams {
  p_place_id: string;
  p_dish_name: string;
  p_price_tier?: PriceTier | null;
  p_is_popular?: boolean;
}

export interface OwnerRemoveDishParams {
  p_place_id: string;
  p_dish_id: string;
}

export interface OwnerReplyToReviewParams {
  p_review_id: string;
  p_body: string;
}

export interface OwnerDeleteReplyParams {
  p_review_id: string;
}

export interface GetMyOwnedPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  status: PlaceStatus;
  cover_url: string | null;
  rating_avg: number;
  rating_count: number;
  unreplied_reviews: number;
  timings?: PlaceTimings | null;
}

/**
 * 017_owner_places_suggestions_hours.sql Types
 */

export type SuggestionStatus = 'new' | 'done' | 'dismissed';

export interface PlaceSuggestion {
  id: string;
  user_id: string;
  name: string;
  area: string | null;
  note: string | null;
  status: SuggestionStatus;
  created_at: string;
}

export interface SuggestPlaceParams {
  p_name: string;
  p_area?: string | null;
  p_note?: string | null;
}

export interface AdminListSuggestionsParams {
  p_status?: SuggestionStatus | 'all';
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminSuggestionItem {
  id: string;
  name: string;
  area: string | null;
  note: string | null;
  status: SuggestionStatus;
  created_at: string;
  user_id: string;
  username: string;
  display_name: string | null;
}

export interface AdminReviewSuggestionParams {
  p_id: string;
  p_status: SuggestionStatus;
}

/**
 * 018_profile_settings_delete_account.sql Types
 */

export interface DeleteMyAccountParams {
  p_confirm: string;
}

/**
 * 020_posts.sql Types
 */

export type PostMediaType = 'photo' | 'video';

export type PostStatus = 'active' | 'hidden' | 'removed';

export interface Post {
  id: string;
  user_id: string;
  place_id: string;
  media_type: PostMediaType;
  media_urls: string[];
  thumbnail_url: string | null;
  caption: string | null;
  dish_name: string | null;
  like_count: number;
  comment_count: number;
  status: PostStatus;
  created_at: string;
  updated_at: string;
}

export type PostRow = Post;

export interface PostInsert {
  id?: string;
  user_id?: string;
  place_id: string;
  media_type: PostMediaType;
  media_urls: string[];
  thumbnail_url?: string | null;
  caption?: string | null;
  dish_name?: string | null;
  like_count?: number;
  comment_count?: number;
  status?: PostStatus;
  created_at?: string;
  updated_at?: string;
}

export interface PostsTable {
  Row: Post;
  Insert: PostInsert;
  Update: Partial<PostInsert>;
}

/**
 * 021_craves_feed.sql Types
 */

export type CravesFeedScope = 'nearby' | 'all';

export interface GetCravesFeedParams {
  p_scope: CravesFeedScope;
  p_lat?: number | null;
  p_lng?: number | null;
  p_radius_m?: number;
  p_page_size?: number;
  p_page_offset?: number;
  p_as_of?: string | null;
}

export interface CravesFeedItem {
  post_id: string;
  author_id: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  author_is_verified: boolean;
  place_id: string;
  place_name: string;
  place_type: PlaceType;
  place_price_tier: PriceTier | null;
  place_diet_type: DietType | null;
  place_rating_avg: number;
  place_rating_count: number;
  place_is_open: boolean | null;
  place_lat: number;
  place_lng: number;
  distance_m: number | null;
  media_type: PostMediaType;
  media_urls: string[];
  thumbnail_url: string | null;
  caption: string | null;
  dish_name: string | null;
  like_count: number;
  comment_count: number;
  created_at: string;
  feed_score: number;
  liked_by_me: boolean;
}

/**
 * 022_likes_comments.sql Types
 */

export interface PostLike {
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface PostLikesTable {
  Row: PostLike;
  Insert: Omit<PostLike, 'created_at'> & { created_at?: string };
  Update: Partial<Omit<PostLike, 'user_id' | 'post_id'>>;
}

export type PostCommentStatus = 'active' | 'hidden' | 'removed';

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  status: PostCommentStatus;
  created_at: string;
}

export interface PostCommentInsert {
  id?: string;
  post_id: string;
  user_id: string;
  body: string;
  status?: PostCommentStatus;
  created_at?: string;
}

export interface PostCommentsTable {
  Row: PostComment;
  Insert: PostCommentInsert;
  Update: Partial<PostCommentInsert>;
}

export interface PostCommentItem {
  comment_id: string;
  author_id: string;
  author_username: string | null;
  author_display_name: string | null;
  author_avatar_url: string | null;
  author_is_verified: boolean;
  body: string;
  created_at: string;
  is_mine: boolean;
  can_delete: boolean;
}

export interface SetPostLikeParams {
  p_post_id: string;
  p_liked: boolean;
}

export interface AddPostCommentParams {
  p_post_id: string;
  p_body: string;
}

export interface DeletePostCommentParams {
  p_comment_id: string;
}

export interface GetPostCommentsParams {
  p_post_id: string;
  p_page_size?: number;
  p_page_offset?: number;
}

/**
 * 023_follows_profiles.sql Types
 */

export interface SetFollowParams {
  p_user_id: string;
  p_follow: boolean;
}

export interface GetPublicProfileParams {
  p_user_id: string;
}

export interface PublicProfileResult {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  account_type: 'user' | 'owner' | string;
  is_verified: boolean;
  followers_count: number;
  following_count: number;
  posts_count: number;
  total_yums: number;
  is_following: boolean;
  is_me: boolean;
}

export type FollowListKind = 'followers' | 'following';

export interface GetFollowListParams {
  p_user_id: string;
  p_kind: FollowListKind;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface FollowListItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  account_type: 'user' | 'owner' | string;
  is_verified: boolean;
  is_following: boolean;
  is_me: boolean;
  followed_at: string;
}

export interface GetUserPostsParams {
  p_user_id: string;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface UserPostItem {
  post_id: string;
  media_type: 'photo' | 'video';
  media_urls: string[];
  thumbnail_url: string | null;
  place_id: string;
  place_name: string;
  like_count: number;
  comment_count: number;
  created_at: string;
}

/**
 * 024_notifications.sql Types
 */

export type NotificationType =
  | 'yum'
  | 'comment'
  | 'follow'
  | 'review'
  | 'review_reply';

export interface NotificationRow {
  id: string;
  recipient_id: string;
  actor_id: string;
  type: NotificationType;
  post_id: string | null;
  comment_id: string | null;
  place_id: string | null;
  review_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsTable {
  Row: NotificationRow;
  Insert: Omit<NotificationRow, 'id' | 'created_at'> & {
    id?: string;
    created_at?: string;
  };
  Update: Partial<Omit<NotificationRow, 'id'>>;
}

export interface GetNotificationsParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GetNotificationsResult {
  notification_id: string;
  type: NotificationType;
  actor_id: string;
  actor_username: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  actor_is_verified: boolean;
  post_id: string | null;
  post_thumbnail_url: string | null;
  place_id: string | null;
  place_name: string | null;
  comment_body: string | null;
  is_following_actor: boolean;
  is_read: boolean;
  created_at: string;
}

export interface MarkNotificationsReadParams {
  p_ids?: string[] | null;
}

export interface DeleteMyNotificationParams {
  p_id: string;
}

/**
 * 025_chat.sql Types
 */

export type ConversationKind = 'direct' | 'group';

export interface ConversationRow {
  id: string;
  kind: ConversationKind;
  title: string | null;
  direct_key: string | null;
  created_by: string | null;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  avatar_url: string | null;
}

export type ConversationMemberRole = 'member' | 'admin';
export type ConversationMemberState = 'active' | 'pending' | 'declined' | 'left';

export interface ConversationMemberRow {
  conversation_id: string;
  user_id: string;
  role: ConversationMemberRole;
  state: ConversationMemberState;
  requested_by: string | null;
  joined_at: string;
  last_read_at: string | null;
}

export type SystemEvent =
  | 'created'
  | 'joined'
  | 'left'
  | 'removed'
  | 'renamed'
  | 'admin_added'
  | 'photo_changed';

export type MessageKind = 'text' | 'post' | 'place' | 'system' | 'poll';
export type MessageStatus = 'active' | 'removed';

export interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  kind: MessageKind;
  body: string | null;
  post_id: string | null;
  place_id: string | null;
  status: MessageStatus;
  created_at: string;
  system_event: SystemEvent | null;
  target_id: string | null;
  poll_id?: string | null;
}

export interface UserBlockRow {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export interface ConversationsTable {
  Row: ConversationRow;
  Insert: never;
  Update: never;
}

export interface ConversationMembersTable {
  Row: ConversationMemberRow;
  Insert: never;
  Update: never;
}

export interface MessagesTable {
  Row: MessageRow;
  Insert: never;
  Update: never;
}

export interface UserBlocksTable {
  Row: UserBlockRow;
  Insert: never;
  Update: never;
}

export interface IsConversationMemberParams {
  p_conversation_id: string;
}

export interface IsBlockedBetweenParams {
  p_a: string;
  p_b: string;
}

export interface StartDirectConversationParams {
  p_user_id: string;
}

export interface SendMessageParams {
  p_conversation_id: string;
  p_kind: MessageKind;
  p_body?: string | null;
  p_post_id?: string | null;
  p_place_id?: string | null;
}

export interface RespondToRequestParams {
  p_conversation_id: string;
  p_accept: boolean;
}

export interface MarkConversationReadParams {
  p_conversation_id: string;
}

export interface LeaveConversationParams {
  p_conversation_id: string;
}

export interface SetUserBlockParams {
  p_user_id: string;
  p_block: boolean;
}

export interface GetBlockedUsersParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface BlockedUserItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  blocked_at: string;
}

export type ConversationFilter = 'inbox' | 'requests';

export interface GetConversationsParams {
  p_filter?: ConversationFilter;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface ConversationListItem {
  conversation_id: string;
  kind: ConversationKind;
  title: string | null;
  other_user_id: string | null;
  other_username: string | null;
  other_display_name: string | null;
  other_avatar_url: string | null;
  other_is_verified: boolean | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
  is_request: boolean;
  requested_by_me: boolean;
  group_avatar_url: string | null;
}

export interface GetMessagesParams {
  p_conversation_id: string;
  p_page_size?: number;
  p_before?: string | null;
}

export interface ChatMessageItem {
  message_id: string;
  sender_id: string;
  sender_username: string | null;
  sender_display_name: string | null;
  sender_avatar_url: string | null;
  is_mine: boolean;
  kind: MessageKind;
  body: string | null;
  created_at: string;
  post_id: string | null;
  post_thumbnail_url: string | null;
  post_media_type: PostMediaType | string | null;
  post_dish_name: string | null;
  post_place_name: string | null;
  place_id: string | null;
  place_name: string | null;
  place_type: PlaceType | string | null;
  place_cover_url: string | null;
  place_rating_avg: number | null;
  place_rating_count: number | null;
  place_price_tier: PriceTier | number | null;
  system_event?: SystemEvent | null;
  target_user_id?: string | null;
  target_display_name?: string | null;
  target_username?: string | null;
  poll_id?: string | null;
}

export interface GetShareTargetsParams {
  p_query?: string | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface ShareTargetItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  conversation_id: string | null;
  last_message_at: string | null;
  is_recent: boolean;
}

export type ShareKind = 'post' | 'place';

export interface ShareToUsersParams {
  p_user_ids: string[];
  p_kind: ShareKind | string;
  p_post_id?: string | null;
  p_place_id?: string | null;
  p_body?: string | null;
}

export interface ShareRecipientResult {
  target_user_id: string;
  ok: boolean;
  error: string | null;
  conversation_id: string | null;
}

export interface DeleteMyMessageParams {
  p_message_id: string;
}

/**
 * 027_group_chats.sql Types
 */

export interface IsGroupAdminParams {
  p_conversation_id: string;
}

export interface CreateGroupParams {
  p_title: string;
  p_user_ids: string[];
}

export interface AddGroupMembersParams {
  p_conversation_id: string;
  p_user_ids: string[];
}

export interface RemoveGroupMemberParams {
  p_conversation_id: string;
  p_user_id: string;
}

export interface SetGroupAdminParams {
  p_conversation_id: string;
  p_user_id: string;
  p_admin: boolean;
}

export interface RenameGroupParams {
  p_conversation_id: string;
  p_title: string;
}

export interface GetGroupMembersParams {
  p_conversation_id: string;
}

export interface GroupMemberItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  role: ConversationMemberRole;
  is_me: boolean;
}

export interface GetGroupCandidatesParams {
  p_conversation_id?: string | null;
  p_query?: string | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GroupCandidateItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
}

/**
 * 028_group_polish.sql Types
 */

export interface SetGroupPhotoParams {
  p_conversation_id: string;
  p_avatar_url: string | null;
}

export interface AddSystemMessageParams {
  p_conversation_id: string;
  p_actor_id: string;
  p_event: SystemEvent;
  p_target_id?: string | null;
  p_body?: string | null;
}

export type ShareDestinationKind = 'person' | 'group';

export interface GetShareDestinationsParams {
  p_query?: string | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface ShareDestinationItem {
  dest_kind: ShareDestinationKind;
  user_id: string | null;
  conversation_id: string | null;
  title: string | null;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  member_count: number | null;
  last_message_at: string | null;
  is_recent: boolean;
}

export interface ShareToDestinationsParams {
  p_user_ids: string[];
  p_conversation_ids: string[];
  p_kind: ShareKind | string;
  p_post_id?: string | null;
  p_place_id?: string | null;
  p_body?: string | null;
}

export interface ShareDestinationResult {
  dest_user_id: string | null;
  dest_conversation_id: string | null;
  ok: boolean;
  error: string | null;
  conversation_id: string | null;
}

/**
 * 029_group_polls.sql Types
 */

export type PollStatus = 'open' | 'closed';

export interface PollRow {
  id: string;
  conversation_id: string;
  created_by: string | null;
  title: string;
  status: PollStatus;
  closes_at: string;
  closed_at: string | null;
  created_at: string;
}

export interface PollOptionRow {
  id: string;
  poll_id: string;
  place_id: string | null;
  place_name: string;
  position: number;
}

export interface PollVoteRow {
  poll_id: string;
  user_id: string;
  option_id: string;
  created_at: string;
}

export interface PollsTable {
  Row: PollRow;
  Insert: never;
  Update: never;
}

export interface PollOptionsTable {
  Row: PollOptionRow;
  Insert: never;
  Update: never;
}

export interface PollVotesTable {
  Row: PollVoteRow;
  Insert: never;
  Update: never;
}

export interface PollIsOpenParams {
  p_poll_id: string;
}

export interface CreatePollParams {
  p_conversation_id: string;
  p_title?: string | null;
  p_place_ids: string[];
  p_duration_minutes?: number;
}

export interface VotePollParams {
  p_poll_id: string;
  p_option_id?: string | null;
}

export interface ClosePollParams {
  p_poll_id: string;
}

export interface GetPollParams {
  p_poll_id: string;
}

export interface GetPollItem {
  poll_id: string;
  conversation_id: string;
  title: string;
  status: PollStatus;
  closes_at: string;
  created_by: string | null;
  creator_display_name: string | null;
  creator_username: string | null;
  total_votes: number;
  my_option_id: string | null;
  can_close: boolean;
  option_id: string;
  option_position: number;
  place_id: string | null;
  place_name: string;
  place_type: PlaceType | string | null;
  place_cover_url: string | null;
  place_rating_avg: number | null;
  place_rating_count: number | null;
  place_price_tier: PriceTier | number | null;
  place_lat: number | null;
  place_lng: number | null;
  votes: number;
  is_winner: boolean;
}

export interface GetPollVotersParams {
  p_poll_id: string;
  p_option_id: string;
  p_page_size?: number;
}

export interface PollVoterItem {
  user_id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  voted_at: string;
}

/**
 * 030_stories.sql Types
 */

export type StoryStatus = 'active' | 'removed';
export type StoryMediaType = 'photo' | 'video';
export type StoryAudience = 'followers' | 'public';
export type StoryLabel = 'special' | 'fresh' | 'offer' | 'notice';

export interface StoryRow {
  id: string;
  user_id: string;
  media_type: StoryMediaType;
  media_url: string;
  thumbnail_url: string | null;
  caption: string | null;
  place_id: string | null;
  audience: StoryAudience;
  label: StoryLabel | null;
  status: StoryStatus;
  created_at: string;
  expires_at: string;
}

export interface StoryViewRow {
  story_id: string;
  viewer_id: string;
  viewed_at: string;
}

export interface StoriesTable {
  Row: StoryRow;
  Insert: never;
  Update: never;
}

export interface StoryViewsTable {
  Row: StoryViewRow;
  Insert: never;
  Update: never;
}

export interface CanViewStoriesOfParams {
  p_author_id: string;
}

export interface CreateStoryParams {
  p_media_type: StoryMediaType | string;
  p_media_url: string;
  p_thumbnail_url?: string | null;
  p_caption?: string | null;
  p_place_id?: string | null;
}

export interface GetStoryFeedParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface StoryFeedItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  is_me: boolean;
  story_count: number;
  unseen_count: number;
  has_unseen: boolean;
  latest_story_at: string;
}

export interface GetUserStoriesParams {
  p_user_id: string;
}

export interface UserStoryItem {
  story_id: string;
  user_id: string;
  media_type: StoryMediaType;
  media_url: string;
  thumbnail_url: string | null;
  caption: string | null;
  place_id: string | null;
  place_name: string | null;
  created_at: string;
  expires_at: string;
  seen: boolean;
  view_count: number | null;
  audience: StoryAudience;
  label: StoryLabel | null;
}

export interface MarkStoryViewedParams {
  p_story_id: string;
}

export interface GetStoryViewersParams {
  p_story_id: string;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface StoryViewerItem {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  viewed_at: string;
}

export interface DeleteMyStoryParams {
  p_story_id: string;
}

/**
 * 031_read_receipts.sql Types
 */

export interface GetConversationReadsParams {
  p_conversation_id: string;
}

export interface ConversationReadItem {
  user_id: string;
  last_read_at: string | null;
}

/**
 * 032_owner_stories.sql Types
 */

export interface StoryIsVisibleParams {
  p_author_id: string;
  p_audience: StoryAudience | string;
}

export interface CreateOwnerStoryParams {
  p_media_type: StoryMediaType | string;
  p_media_url: string;
  p_thumbnail_url?: string | null;
  p_caption?: string | null;
  p_place_id: string;
  p_label: StoryLabel | string;
}

export interface GetNearbyOwnerStoriesParams {
  p_lat: number;
  p_lng: number;
  p_radius_m?: number;
  p_page_size?: number;
}

export interface NearbyOwnerStoryItem {
  place_id: string;
  place_name: string;
  place_cover_url: string | null;
  place_type: string | null;
  owner_id: string;
  owner_display_name: string | null;
  story_count: number;
  unseen_count: number;
  has_unseen: boolean;
  latest_story_at: string;
  latest_label: StoryLabel | null;
  distance_m: number;
}

export interface GetPlacesStoryStatusParams {
  p_place_ids: string[];
}

export interface PlaceStoryStatusItem {
  place_id: string;
  owner_id: string;
  story_count: number;
  unseen_count: number;
  has_unseen: boolean;
  latest_story_at: string;
}

/**
 * 035_reports.sql Types
 */

export type ReportTargetType =
  | 'post'
  | 'comment'
  | 'story'
  | 'place'
  | 'review'
  | 'message'
  | 'profile';

export type ReportReason =
  | 'spam'
  | 'not_food'
  | 'inappropriate'
  | 'abusive'
  | 'violence'
  | 'fake'
  | 'copyright'
  | 'scam'
  | 'wrong_info'
  | 'other';

export type ReportStatus = 'open' | 'reviewing' | 'actioned' | 'dismissed';

export interface ReportRow {
  id: string;
  reporter_id: string | null;
  target_type: ReportTargetType;
  target_id: string;
  target_user_id: string | null;
  reason: ReportReason;
  details: string | null;
  target_summary: string | null;
  target_media_url: string | null;
  status: ReportStatus;
  resolution_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ReportsTable {
  Row: ReportRow;
  Insert: never;
  Update: never;
}

export interface ReportContentParams {
  p_target_type: ReportTargetType | string;
  p_target_id: string;
  p_reason: ReportReason | string;
  p_details?: string | null;
}

export interface AdminListReportsParams {
  p_status?: ReportStatus | 'all' | string;
  p_target_type?: ReportTargetType | string | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminReportItem {
  report_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  target_summary: string | null;
  target_media_url: string | null;
  reporter_id: string | null;
  reporter_username: string | null;
  target_user_id: string | null;
  target_username: string | null;
  target_display_name: string | null;
  same_target_reports: number;
  resolution_note: string | null;
  reviewed_at: string | null;
}

export interface AdminSetReportStatusParams {
  p_report_id: string;
  p_status: 'reviewing' | 'dismissed' | string;
  p_note?: string | null;
}

/**
 * 036_moderation.sql Types
 */

export type ModerationActionKind = 'hide' | 'remove' | 'warn' | 'suspend' | 'ban';
export type UserSanctionKind = 'suspension' | 'ban';
export type ModerationNoticeKind =
  | 'warning'
  | 'content_removed'
  | 'suspension'
  | 'ban'
  | 'sanction_lifted'
  | 'appeal_result';
export type AppealStatus = 'open' | 'upheld' | 'overturned';

export interface ModerationActionRow {
  id: string;
  report_id: string | null;
  admin_id: string | null;
  action: ModerationActionKind;
  target_type: ReportTargetType | string;
  target_id: string | null;
  target_user_id: string | null;
  reason: ReportReason | string;
  note: string | null;
  snapshot: Record<string, unknown>;
  created_at: string;
}

export interface ModerationActionsTable {
  Row: ModerationActionRow;
  Insert: never;
  Update: never;
}

export interface UserSanctionRow {
  id: string;
  user_id: string;
  kind: UserSanctionKind;
  reason: ReportReason | string;
  message: string;
  starts_at: string;
  ends_at: string | null;
  action_id: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  created_at: string;
}

export interface UserSanctionsTable {
  Row: UserSanctionRow;
  Insert: never;
  Update: never;
}

export interface ModerationNoticeRow {
  id: string;
  user_id: string;
  kind: ModerationNoticeKind;
  title: string;
  body: string;
  content_summary: string | null;
  action_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ModerationNoticesTable {
  Row: ModerationNoticeRow;
  Insert: never;
  Update: never;
}

export interface AppealRow {
  id: string;
  user_id: string;
  action_id: string;
  message: string;
  status: AppealStatus;
  admin_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface AppealsTable {
  Row: AppealRow;
  Insert: never;
  Update: never;
}

export interface AdminModerateContentParams {
  p_report_id: string;
  p_action: 'hide' | 'remove' | string;
  p_reason: ReportReason | string;
  p_note?: string | null;
}

export interface AdminWarnUserParams {
  p_user_id: string;
  p_reason: ReportReason | string;
  p_message: string;
  p_report_id?: string | null;
}

export interface AdminSuspendUserParams {
  p_user_id: string;
  p_days: number;
  p_reason: ReportReason | string;
  p_message: string;
  p_report_id?: string | null;
}

export interface AdminBanUserParams {
  p_user_id: string;
  p_reason: ReportReason | string;
  p_message: string;
  p_report_id?: string | null;
}

export interface AdminLiftSanctionParams {
  p_sanction_id: string;
  p_note?: string | null;
}

export interface AdminUserModerationSummaryResult {
  warnings: number;
  removals: number;
  suspensions: number;
  bans: number;
  active_sanction_id: string | null;
  active_kind: UserSanctionKind | string | null;
  active_until: string | null;
}

export interface AdminListAppealsParams {
  p_status?: AppealStatus | 'all' | string;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface AdminAppealItem {
  appeal_id: string;
  status: AppealStatus;
  message: string;
  created_at: string;
  user_id: string;
  username: string | null;
  display_name: string | null;
  action_id: string;
  action: ModerationActionKind;
  target_type: ReportTargetType | string;
  reason: ReportReason | string;
  target_summary: string | null;
  action_created_at: string;
  admin_note: string | null;
}

export interface AdminResolveAppealParams {
  p_appeal_id: string;
  p_decision: 'upheld' | 'overturned' | string;
  p_note: string;
}

export interface GetMyRestrictionResult {
  sanction_id: string;
  kind: UserSanctionKind;
  ends_at: string | null;
  message: string;
}

export interface GetMyNoticesParams {
  p_page_size?: number;
  p_page_offset?: number;
}

export interface MyNoticeItem {
  notice_id: string;
  kind: ModerationNoticeKind;
  title: string;
  body: string;
  content_summary: string | null;
  created_at: string;
  is_read: boolean;
  can_appeal: boolean;
  appeal_status: AppealStatus | null;
}

export interface MarkNoticesReadParams {
  p_ids?: string[] | null;
}

export interface SubmitAppealParams {
  p_notice_id: string;
  p_message: string;
}

// ==============================================================================
// 037: Owner Insights & Place Telemetry Events
// ==============================================================================

export type PlaceEventType = 'view' | 'directions' | 'share';

export interface PlaceEventRow {
  readonly id: string;
  readonly place_id: string;
  readonly viewer_id: string | null;
  readonly event: PlaceEventType;
  readonly created_at: string;
}

export interface PlaceEventsTable {
  Row: PlaceEventRow;
  Insert: never;
  Update: never;
}

export interface TrackPlaceEventParams {
  p_place_id: string;
  p_event: PlaceEventType | string;
}

export interface CanSeePlaceInsightsParams {
  p_place_id: string;
}

export type PlaceInsightSummaryMetric =
  | 'views'
  | 'unique_viewers'
  | 'directions'
  | 'shares'
  | 'saves'
  | 'yums'
  | 'comments'
  | 'reviews'
  | 'story_views'
  | 'posts';

export interface GetPlaceInsightsSummaryParams {
  p_place_id: string;
  p_days?: number;
}

export interface PlaceInsightsSummaryRow {
  metric: PlaceInsightSummaryMetric | string;
  current_value: number;
  previous_value: number;
}

export interface GetPlaceInsightsDailyParams {
  p_place_id: string;
  p_days?: number;
}

export interface PlaceInsightsDailyRow {
  day: string; // ISO date 'YYYY-MM-DD' in Asia/Kolkata
  views: number;
  directions: number;
  saves: number;
  yums: number;
}

export interface GetPlaceViewHoursParams {
  p_place_id: string;
  p_days?: number;
}

export interface PlaceViewHoursRow {
  hour: number; // 0 to 23 in Asia/Kolkata
  views: number;
}

export interface GetPlaceTopPostsParams {
  p_place_id: string;
  p_days?: number;
  p_limit?: number;
}

export interface PlaceTopPostRow {
  post_id: string;
  media_type: 'photo' | 'video' | string;
  thumbnail_url: string | null;
  caption: string | null;
  dish_name: string | null;
  author_username: string | null;
  yums_in_period: number;
  comments_in_period: number;
  created_at: string;
}

export interface GetOwnerInsightsOverviewParams {
  p_days?: number;
}

export interface OwnerInsightsOverviewRow {
  place_id: string;
  place_name: string;
  place_cover_url: string | null;
  views: number;
  directions: number;
  saves: number;
  yums: number;
  views_previous: number;
}

// ==============================================================================
// 038: Craves Feed Ranking V2 & Post Telemetry
// ==============================================================================

export interface PostViewRow {
  readonly post_id: string;
  readonly viewer_id: string;
  readonly view_count: number;
  readonly max_watched_ms: number;
  readonly first_viewed_at: string;
  readonly last_viewed_at: string;
}

export interface PostViewsTable {
  Row: PostViewRow;
  Insert: never;
  Update: never;
}

export interface PostShareEventRow {
  readonly id: string;
  readonly post_id: string;
  readonly user_id: string;
  readonly created_at: string;
}

export interface PostShareEventsTable {
  Row: PostShareEventRow;
  Insert: never;
  Update: never;
}

export interface PostStatsRow {
  readonly post_id: string;
  readonly unique_viewers: number;
  readonly views: number;
  readonly shares: number;
  readonly updated_at: string;
}

export interface PostStatsTable {
  Row: PostStatsRow;
  Insert: never;
  Update: never;
}

export interface RecordPostViewParams {
  p_post_id: string;
  p_watched_ms: number;
}

export interface RecordPostShareParams {
  p_post_id: string;
}













