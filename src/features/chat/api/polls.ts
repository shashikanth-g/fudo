import { supabase } from '@/lib/supabase';
import {
  GetPollItem,
  PollVoterItem,
} from '@/types/database';
import { mapChatErrorMessage } from './index';

export interface PollOptionItem {
  optionId: string;
  position: number;
  placeId: string | null;
  placeName: string;
  placeType: string | null;
  placeCoverUrl: string | null;
  placeRatingAvg: number | null;
  placeRatingCount: number | null;
  placePriceTier: number | null;
  placeLat: number | null;
  placeLng: number | null;
  votes: number;
  isWinner: boolean;
}

export interface PollData {
  pollId: string;
  conversationId: string;
  title: string;
  status: 'open' | 'closed';
  closesAt: string;
  createdBy: string | null;
  creatorDisplayName: string | null;
  creatorUsername: string | null;
  totalVotes: number;
  myOptionId: string | null;
  canClose: boolean;
  options: PollOptionItem[];
}

export interface CreatePollPayload {
  conversationId: string;
  title?: string | null;
  placeIds: string[];
  durationMinutes?: number;
}

/**
 * Creates a new poll in a group chat.
 */
export async function createPoll({
  conversationId,
  title,
  placeIds,
  durationMinutes = 360,
}: CreatePollPayload): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('create_poll', {
      p_conversation_id: conversationId,
      p_title: title?.trim() ? title.trim() : null,
      p_place_ids: placeIds,
      p_duration_minutes: durationMinutes,
    });

    if (error) throw error;
    return data as string;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Fetches poll metadata and its option results.
 */
export async function getPoll(pollId: string): Promise<PollData | null> {
  try {
    const { data, error } = await supabase.rpc('get_poll', {
      p_poll_id: pollId,
    });

    if (error) throw error;
    const rows = (data as GetPollItem[]) ?? [];
    if (rows.length === 0) return null;

    const first = rows[0];
    const options: PollOptionItem[] = rows.map(r => ({
      optionId: r.option_id,
      position: r.option_position,
      placeId: r.place_id,
      placeName: r.place_name,
      placeType: r.place_type,
      placeCoverUrl: r.place_cover_url,
      placeRatingAvg: r.place_rating_avg,
      placeRatingCount: r.place_rating_count,
      placePriceTier: r.place_price_tier,
      placeLat: r.place_lat,
      placeLng: r.place_lng,
      votes: r.votes,
      isWinner: r.is_winner,
    }));

    return {
      pollId: first.poll_id,
      conversationId: first.conversation_id,
      title: first.title,
      status: first.status,
      closesAt: first.closes_at,
      createdBy: first.created_by,
      creatorDisplayName: first.creator_display_name,
      creatorUsername: first.creator_username,
      totalVotes: first.total_votes,
      myOptionId: first.my_option_id,
      canClose: first.can_close,
      options,
    };
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Casts or retracts a vote on an option in an open poll.
 */
export async function votePoll(
  pollId: string,
  optionId: string | null
): Promise<void> {
  try {
    const { error } = await supabase.rpc('vote_poll', {
      p_poll_id: pollId,
      p_option_id: optionId ?? null,
    });

    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Manually closes a poll.
 */
export async function closePoll(pollId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('close_poll', {
      p_poll_id: pollId,
    });

    if (error) throw error;
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}

/**
 * Fetches voters for a specific poll option.
 */
export async function getPollVoters(
  pollId: string,
  optionId: string,
  pageSize = 30
): Promise<PollVoterItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_poll_voters', {
      p_poll_id: pollId,
      p_option_id: optionId,
      p_page_size: pageSize,
    });

    if (error) throw error;
    return (data as PollVoterItem[]) ?? [];
  } catch (err) {
    throw new Error(mapChatErrorMessage(err));
  }
}
